import { compareGameDates, normalizeGameDate } from '../gameDates.js';
import { isAdultCharacter } from './characterCapacity.js';
import { electiveTiers } from './election.js';
import { electionOrder, presentElection, tallyElection } from './electors.js';
import { refreshLegalClaims } from './governance.js';
import { getPersonalOpinion, logEvent, remember } from './ledger.js';
import { spouseIdsOf } from './marriage.js';
import { rulerOf } from './representation.js';
import { familySupport } from './support.js';

// The Succession module: who succeeds a ruler and how the crown passes. It owns the candidate order under all four laws
// (rulerCandidates), the successor at a death and the election from outside the court (deathSuccession, which the death in
// index.js and the succession forecast both call), the partition step and the legal-claim refresh (reconcileLegalPosition).
// election.js, electors.js and partition.js are its own files: other engine modules import their rules from here.
// Nothing here draws randomness. electOutsider, partitionInheritance and reconcileLegalPosition write to the state; the rest reads.
// This module imports governance.js, representation.js and others that reach it back, so it reads their exports inside
// functions only (CONTRACT.md). Spec: docs/superpowers/specs/2026-11-08-married-in-succession-design.md.

export { ELECTION_REASON_SV, electOutsider, generatedAdultRecord, markGeneratedOrigin, nextSuccessionLaw } from './election.js';
export { partitionInheritance } from './partition.js';

const alive = (person) => Boolean(person && !person.diedAt);
const byBirth = (a, b) => compareGameDates(a.bornAt, b.bornAt) || a.id.localeCompare(b.id);

/** Subjects of an exposed illegitimate_child secret: their claim is contested (spec docs/superpowers/specs/2026-11-09-illegitimate-children-design.md). */
function contestedClaims(state) {
  return new Set((state.secrets || []).filter((secret) => secret.type === 'illegitimate_child' && secret.exposed).map((secret) => secret.subjectId));
}

/** Each person's legal children, every person in state, living or dead. */
export function childIndex(state) {
  const children = new Map();
  for (const person of Object.values(state.people || {})) {
    for (const parentId of person.legalParentIds || []) {
      if (!children.has(parentId)) children.set(parentId, []);
      children.get(parentId).push(person);
    }
  }
  return children;
}

// The adoption record: { adopterId, childId, date } per adoption, in order. A save from before the
// record gets it from its adoption memories (participants: adopter, child).
// Spec: docs/superpowers/specs/2026-11-08-adoption-record-design.md.
export function ensureAdoptions(state) {
  if (Object.hasOwn(state, 'adoptions')) return;
  state.adoptions = (state.memories || []).filter((m) => m?.type === 'adoption')
    .map((m) => ({ adopterId: m.participants?.[0], childId: m.participants?.[1], date: m.date }))
    .filter((entry) => entry.adopterId && entry.childId);
}

export function validateAdoptions(state) {
  const valid = Array.isArray(state.adoptions) && state.adoptions.every((entry) => entry && typeof entry === 'object' && !Array.isArray(entry)
    && Boolean(state.people[entry.adopterId]) && Boolean(state.people[entry.childId])
    && typeof entry.date === 'string' && normalizeGameDate(entry.date) === entry.date);
  if (!valid) throw new Error('Sparfilens adoptioner är ogiltiga.');
}

/** "adopter>child" for every recorded adoption. */
function adoptionPairs(state) {
  return new Set((state.adoptions || []).map((entry) => `${entry.adopterId}>${entry.childId}`));
}

/**
 * The old ruler's descendants through legal-parent links at any depth, eldest child first and each
 * child followed by that child's own line. Dead descendants hold their place and are included.
 */
export function descendantLine(state, oldRuler, children = childIndex(state)) {
  const line = [], seen = new Set();
  const visit = (id) => {
    for (const child of [...(children.get(id) || [])].sort(byBirth)) {
      if (seen.has(child.id) || child.id === oldRuler.id) continue;
      seen.add(child.id);
      line.push(child);
      visit(child.id);
    }
  };
  if (oldRuler) visit(oldRuler.id);
  return line;
}

/** The person's spouses and the other legal parents of the person's legal children, except through an adopted child. */
function partnersOf(state, person, children, adopted) {
  const ids = new Set();
  for (const id of spouseIdsOf(person)) ids.add(id);
  for (const other of Object.values(state.people || {})) if (spouseIdsOf(other).includes(person.id)) ids.add(other.id);
  for (const child of children.get(person.id) || []) {
    for (const parentId of child.legalParentIds) {
      if (adopted.has(`${person.id}>${child.id}`) || adopted.has(`${parentId}>${child.id}`)) continue;
      ids.add(parentId);
    }
  }
  ids.delete(person.id);
  return ids;
}

/**
 * Members of the old ruler's house who married into it: no legal parent in the house, and a partner
 * who is the old ruler or has a legal parent in the house.
 */
export function houseMarriedIn(state, oldRuler, children = childIndex(state)) {
  const ids = new Set();
  if (!oldRuler) return ids;
  const inHouse = (id) => state.people[id]?.familyId === oldRuler.familyId;
  const rooted = (person) => person.id === oldRuler.id || (person.legalParentIds || []).some(inHouse);
  const adopted = adoptionPairs(state);
  for (const person of Object.values(state.people || {})) {
    if (person.familyId !== oldRuler.familyId || rooted(person)) continue;
    const partners = [...partnersOf(state, person, children, adopted)];
    if (partners.some((id) => inHouse(id) && rooted(state.people[id]))) ids.add(person.id);
  }
  return ids;
}

/**
 * Primogeniture: the old ruler's line depth first, then the house's other members by age, then
 * married-in persons and outsiders, adults only, by age. `people` is the pool of possible successors.
 * A contested claim (an exposed illegitimate_child secret) leaves the line and the house and stands
 * after them, by age, ahead of everyone else.
 */
export function primogenitureCandidates(state, oldRuler, people, isAdult) {
  const pool = new Set(people.map((p) => p.id)), children = childIndex(state), contested = contestedClaims(state);
  const line = oldRuler ? descendantLine(state, oldRuler, children).filter((p) => pool.has(p.id)) : [];
  const placed = new Set(line.map((p) => p.id)), marriedIn = houseMarriedIn(state, oldRuler, children);
  const kin = people.filter((p) => !placed.has(p.id) && p.familyId === oldRuler?.familyId && !marriedIn.has(p.id)).sort(byBirth);
  for (const p of kin) placed.add(p.id);
  const doubted = [...line, ...kin].filter((p) => contested.has(p.id)).sort(byBirth);
  const rest = people.filter((p) => !placed.has(p.id) && isAdult(p)).sort(byBirth);
  return [...[...line, ...kin].filter((p) => !contested.has(p.id)), ...doubted, ...rest];
}

// The candidate order under the four laws.

/** Merit: diplomacy and stewardship plus a tenth of the family's support. `excludedIds` leaves a departing person's offices, sanctuary and claim out of that support. */
const meritScore = (state, person, excludedIds) => person.skills.diplomacy + person.skills.stewardship + familySupport(state, state.families[person.familyId], excludedIds) / 10;

/** Everyone alive but the old ruler and `excludedIds`, in state order. */
const successorPool = (state, oldRuler, excludedIds) => Object.values(state.people || {}).filter((person) => alive(person) && person.id !== oldRuler?.id && !excludedIds.includes(person.id));

/** The elective order and the electors' vote on it. Reads only and draws nothing. */
function electiveTally(state, oldRuler, people, excludedIds) {
  const score = (person) => meritScore(state, person, excludedIds), tiers = electiveTiers(state, oldRuler, people, score);
  return { ordered: [...tiers.adults, ...tiers.minors, ...tiers.others], tally: tallyElection(state, oldRuler, tiers, score, (fromId, toId) => getPersonalOpinion(state, fromId, toId)) };
}

/**
 * Who stands to succeed `oldRuler`, first in line first, under the realm's law: merit ranks the adults by meritScore; the elective
 * law puts the electors' winner first in the elective order (election.js, electors.js); primogeniture and partition follow the
 * line (primogenitureCandidates). `excludedIds` drops people from the list and their support from merit. Reads only and draws nothing.
 */
export function rulerCandidates(state, oldRuler = rulerOf(state), excludedIds = []) {
  const people = successorPool(state, oldRuler, excludedIds), adult = (person) => isAdultCharacter(person, state.date);
  if (state.realm.successionLaw === 'merit') return people.filter(adult).sort((a, b) => meritScore(state, b, excludedIds) - meritScore(state, a, excludedIds) || a.id.localeCompare(b.id));
  if (state.realm.successionLaw === 'elective') { const { ordered, tally } = electiveTally(state, oldRuler, people, excludedIds); return electionOrder(ordered, tally); }
  return primogenitureCandidates(state, oldRuler, people, adult);
}

// The crown at a death.

/**
 * The successor if `oldRuler` dies today, and whether the electors must look outside the court. The death (killPeople in
 * index.js) and the succession forecast both ask this, so the forecast names whom the death will crown.
 * A ruler who held the lawful claim (`lawfulBeforeId`, the lawful ruler before the death) is followed by the claim's next
 * holder: after a death the legal refresh has passed the claim on already, and in a forecast it would pass to the first
 * candidate. When no candidate exists the dead ruler keeps the claim, and nobody follows. A ruler without the claim is
 * followed by the first candidate. `excludedIds` works as in rulerCandidates; the forecast excludes the ruler it asks about.
 * `fromOutside` is the one home of the outsider rule: under the elective law nobody to crown means a generated person from
 * outside the court (electOutsider), and under the other laws the realm ends. Reads only and draws nothing.
 */
export function deathSuccession(state, oldRuler, { lawfulBeforeId = state.realm.lawfulRulerId, excludedIds = [] } = {}) {
  const lawful = state.people[state.realm.lawfulRulerId];
  const claimHolder = () => oldRuler.id === lawful?.id && state.realm.alive ? rulerCandidates(state, oldRuler, excludedIds)[0] : lawful;
  const candidate = oldRuler.id === lawfulBeforeId ? claimHolder() : rulerCandidates(state, oldRuler, excludedIds)[0];
  const successor = alive(candidate) && !excludedIds.includes(candidate.id) ? candidate : null;
  return { successor, fromOutside: !successor && state.realm.successionLaw === 'elective' };
}

/** The electors' vote if `oldRuler` died today, as presentElection shows it at `precision`; null unless the law is elective. Reads only and draws nothing. */
export function electionForecast(state, oldRuler, excludedIds, precision) {
  if (state.realm.successionLaw !== 'elective') return null;
  return presentElection(state, electiveTally(state, oldRuler, successorPool(state, oldRuler, excludedIds), excludedIds).tally, precision);
}

/**
 * The legal-claim refresh: governance.js passes a dead lawful ruler's claim to the first candidate and names the legal heir.
 * A change of lawful ruler logs one legal_succession event and one inherited_claim memory. Draws nothing.
 */
export function reconcileLegalPosition(state, events) {
  const previousId = state.realm.lawfulRulerId;
  refreshLegalClaims(state);
  if (previousId && state.realm.lawfulRulerId && previousId !== state.realm.lawfulRulerId) {
    const person = state.people[state.realm.lawfulRulerId];
    const event = logEvent(state, events, 'legal_succession', 'Det rättsliga tronanspråket förs vidare', person.name + ' ärver den erkända rätten. Faktisk kontroll över tronen prövas separat.', [previousId, person.id]);
    remember(state, 'inherited_claim', event.title, event.participants, { causeId: event.id });
  }
}
