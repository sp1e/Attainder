import { hashRoll } from './duels.js';
import { isImprisoned } from './prisoners.js';
import { createRumor, EVERYONE } from './rumors.js';
import { isAdultCharacter } from './characterCapacity.js';
import { getPersonalOpinion } from './ledger.js';
import { controlledFamily } from './representation.js';

// Court gossip: once a year, in the NPC intrigue step, the court passes on one true rumor about an unexposed affair or
// illegitimate child (a whisper) and one made-up rumor from someone who thinks badly of a person in another house (a
// slander). Both read as a spread_rumor rumor does: hearsay, no named culprit, heard by every family. A player who sees
// `Otrohet` or `Oäkta börd` can no longer tell that it came from the player's own `Sprida rykte`, or that it is false.
// Rolls are hashes of the record and the date (hashRoll, as duels.js), so no random stream moves and a saved campaign
// keeps every later draw it would have made.

export const WHISPER_CHANCE = 0.15;
export const SLANDER_CHANCE = 0.2;
// The slanderer's opinion of the one slandered must be below this.
export const SLANDER_OPINION = -10;
// A whisper's topic by the secret's type.
export const WHISPERED = Object.freeze({ affair: 'affair', illegitimate_child: 'illegitimate' });
export const SLANDER_TOPICS = Object.freeze(['affair', 'illegitimate']);
const HEARSAY = 'osäker';

const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const alive = (person) => Boolean(person) && !person.diedAt;
const personOf = (state, id) => (typeof id === 'string' && Object.hasOwn(state.people, id) ? state.people[id] : null);
const rumors = (state) => (Array.isArray(state.rumors) ? state.rumors : []);

// The first unexposed affair or illegitimate child, in id order, about a living person, not yet whispered, whose roll passes.
function whisper(state) {
  const told = new Set(rumors(state).filter((rumor) => rumor.sourceKind === 'whisper').map((rumor) => rumor.sourceId));
  const secrets = (Array.isArray(state.secrets) ? state.secrets : []).filter((secret) => Object.hasOwn(WHISPERED, secret.type) && !secret.exposed && !told.has(secret.id)).sort(byId);
  const secret = secrets.find((candidate) => alive(personOf(state, candidate.subjectId)) && hashRoll(`${candidate.id}|${state.date}|whisper`) < WHISPER_CHANCE);
  if (!secret) return null;
  return createRumor(state, { topic: WHISPERED[secret.type], subjectId: secret.subjectId, claimedActorId: null, truthful: true, reliability: HEARSAY, sourceKind: 'whisper', sourceId: secret.id, heardByFamilyId: EVERYONE });
}

// The pair with the lowest opinion of the slanderer (a free living adult outside the controlled family) of a living adult
// of another house, below SLANDER_OPINION, who has not slandered that person before; the earlier ids on a tie. Its roll
// decides whether it is told. A told pair steps aside, so the court does not repeat one story about one person.
function slander(state) {
  const controlled = controlledFamily(state)?.id ?? null;
  const adults = Object.values(state.people).filter((person) => alive(person) && isAdultCharacter(person, state.date)).sort(byId);
  const told = new Set(rumors(state).filter((rumor) => rumor.sourceKind === 'slander').map((rumor) => `${rumor.sourceId}|${rumor.subjectId}`));
  let worst = null;
  for (const spreader of adults) {
    if (spreader.familyId === controlled || isImprisoned(state, spreader.id)) continue;
    for (const target of adults) {
      if (target.familyId === spreader.familyId || told.has(`${spreader.id}|${target.id}`)) continue;
      const opinion = getPersonalOpinion(state, spreader.id, target.id);
      if (opinion < SLANDER_OPINION && (!worst || opinion < worst.opinion)) worst = { spreader, target, opinion };
    }
  }
  if (!worst) return null;
  const key = `${worst.spreader.id}|${worst.target.id}|${state.date}|slander`;
  if (!(hashRoll(key) < SLANDER_CHANCE)) return null;
  const topic = hashRoll(`${key}|topic`) < 0.5 ? SLANDER_TOPICS[0] : SLANDER_TOPICS[1];
  return createRumor(state, { topic, subjectId: worst.target.id, claimedActorId: null, truthful: false, reliability: HEARSAY, sourceKind: 'slander', sourceId: worst.spreader.id, heardByFamilyId: EVERYONE });
}

/**
 * The year's court gossip, called at the end of npcPlotStep: at most one whisper and one slander. Returns the new
 * rumors. Draws no randomness.
 */
export function courtGossip(state) {
  if (state.status?.ended) return [];
  return [whisper(state), slander(state)].filter(Boolean);
}
