import { addGameMonths, compareGameDates } from '../gameDates.js';
import { isAdultCharacter } from './characterCapacity.js';
import { rulerBarred } from './council.js';
import { COURT_STORY_TYPES, courtClosedReason, courtStoryChoices, refreshCourtStories, resolveCourtStory } from './court.js';
import { punishCrimeChoices, punishCrimeClosedReason, resolvePunishment } from './crimes.js';
import { eventChainChoices, eventChainClosedReason, refreshEventChains, resolveEventChain } from './eventChains.js';
import { regencyVeto } from './governance.js';
import { treatCondition } from './health.js';
import { logEvent, opinionCause, remember } from './ledger.js';
import { plotUncoveredChoices, plotUncoveredClosedReason, resolvePlotUncovered } from './npcPlots.js';
import { isImprisoned, ransomChoices, ransomClosedReason, resolveRansom } from './prisoners.js';
import { activeRepresentative, canRule, consumeRoyalConsent, controlledFamily, householdRepresentative, payStory, realmExecutive, royalDecisionReason, rulerOf, stressFor } from './representation.js';
import { exposeSecret, plotSecretFor } from './secrets.js';
import { directedStoryChoices, directedStoryInvalidReason, refreshDirectedStories, resolveDirectedStory } from './storyDirector.js';

// The story registry: one row per story type, and the one place the engine and the calendar adapter learn what a type does.
// A row holds:
// - `choices(state, story, ctx)`: the choices the player sees. Reads only.
// - `resolve(state, story, choiceId, events, ctx)`: applies a choice to an open story and settles it.
// - `refresh(state, events, ctx)`: the pass that closes, expires or reopens stories of the type. Rows share passes, and
//   refreshStoryTypes runs each pass of REFRESH_PASSES once, in that order.
// - `closedReason(state, story, ctx)`: why the story falls now, or ''. The row's pass applies it.
// - `lapsesAtDue`: the status in which the story's due date is a calendar step of its own ('open', 'waiting' or null).
// - `stopsAdvance`: the interruption a newly opened story gives a longer advance ('character-story', 'health-care' or null).
//   A ransom offer stops one only through the ransom watch the player turns on (src/runtime/characterWatches.js).
// - `closesWithRealm`: whether the realm's dissolution closes the story while it is open or waiting.
// - `staleChoices`: what an open story may fall back to after two years, after `defer` and before its first open choice. null keeps it open.
// - `promise`: the story is an office promise. It can be deferred, waits, reopens on its due date and records `reopenedAt`,
//   which normalization checks (isPromiseStory).
// The rows of the cases pass also hold `closedLog(story)`, the participants of the closing entry (null closes without one),
// and may hold `keep(state, story, events)`, which runs on a story that stays. The cases pass gives their `closedReason` a `ctx`
// with two more keys: `empowered`, the ids of the ruler and of the people the player acts through, and `ownFamilyId`.
// `ctx` comes from storyTypeContext.js: the engine's transitions as its own keys (`crown`, `assignOffice`, `militaryReadiness` and the rest
// of actionHooks), `automatic`, which marks a choice the engine makes, `storyContext(eventType)` and `chainContext()`, the contexts of
// directed stories and chains, and `resolve(story, choiceId)`, which settles a directed story past its due date. The court, crime and
// plot rows pass `ctx` where court.js, crimes.js and npcPlots.js take the engine's hooks. No module this file imports imports it back.

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
const alive = (person) => Boolean(person && !person.diedAt);
const has = (person, trait) => Boolean(person?.traits?.includes(trait));
const nextId = (state, prefix) => `${prefix}-${++state.sequence}`;
const adult = (state, person) => isAdultCharacter(person, state.date);
const familyMembers = (state, id) => Object.values(state.people || {}).filter(alive).filter((p) => p.familyId === id);
const byAge = (state, people) => [...people].sort((a, b) => compareGameDates(a.bornAt, b.bornAt) || a.id.localeCompare(b.id));
const DEFERRED = Symbol('deferred');
const DEFAULT_STALE = Object.freeze(['observe', 'watch', 'rest', 'keep', 'break', 'resist', 'refuse']);
// A care decision left for two years watches, so the household pays nothing for rest it never chose.
const CARE_STALE = Object.freeze(DEFAULT_STALE.filter((id) => id !== 'rest'));

// Why the payer cannot pay `amount`, or '': the realm under a ruler's mandate, the family under a capable representative.
function costReason(state, amount, publicFunds) {
  if (publicFunds) return !canRule(state) ? 'Kräver härskarmandat.' : state.realm.treasury < amount ? 'Otillräcklig statskassa.' : '';
  return !householdRepresentative(state) ? 'Familjen saknar en handlingsförmögen företrädare.' : (controlledFamily(state)?.treasury || 0) < amount ? 'Otillräcklig familjekassa.' : '';
}

// Checks the choice against the story's own list, applies it with `apply` and settles the story with one 'choice' entry.
// `actorOf` names who answers, read before the choice applies; `spend` pays for that answer.
function settled(apply, actorOf = (state) => activeRepresentative(state)) {
  return (state, story, choiceId, events, ctx) => {
    const choice = storyTypeChoices(state, story, ctx).find((item) => item.id === choiceId);
    if (!choice || choice.disabledReason) throw new Error(choice?.disabledReason || 'Valet är inte giltigt.');
    const actor = actorOf(state, story, ctx);
    const spend = (amount, publicFunds, tag) => payStory(state, amount, publicFunds, tag, ctx.automatic);
    if (apply(state, story, choiceId, events, { ...ctx, actor, choice, spend }) === DEFERRED) return;
    story.status = 'resolved'; story.choiceId = choiceId; story.resolvedAt = state.date;
    logEvent(state, events, 'choice', story.title, `${choice.label}. ${choice.description}`, [...new Set([story.actorId, actor?.id])]);
  };
}

// Directed stories (storyDirector.js) and chains (eventChains.js).
const refreshChains = (state, events, ctx) => refreshEventChains(state, events, ctx.chainContext());
const refreshDirected = (state, events, ctx) => refreshDirectedStories(state, events, ctx.storyContext(), { resolve: ctx.resolve });
const refreshCourt = (state, events, ctx) => refreshCourtStories(state, events, ctx);

// The cases: a row closes its story by `closedReason`, chronicled through `closedLog`, or else keeps it with `keep`.
function refreshCases(state, events, ctx) {
  // A crime case or an uncovered plot cannot be answered against the ruler or the person the player acts through (imprisonPerson refuses them), so the story falls when its actor gains that power.
  const empowered = new Set([state.offices.ruler.holderId, activeRepresentative(state)?.id, householdRepresentative(state)?.id].filter(Boolean));
  const caseCtx = { ...ctx, empowered, ownFamilyId: controlledFamily(state)?.id };
  for (const story of state.stories.filter((item) => ['open', 'waiting'].includes(item.status))) {
    const row = storyTypeOf(story);
    if (row.refresh !== refreshCases) continue;
    const resolution = row.closedReason(state, story, caseCtx);
    if (!resolution) { row.keep?.(state, story, events); continue; }
    story.status = 'closed'; story.resolvedAt = state.date; story.resolution = resolution;
    const participants = row.closedLog?.(story);
    if (participants) logEvent(state, events, 'story_closed', story.title, resolution, participants);
  }
}

function careChoices(state) {
  const actor = activeRepresentative(state); const cost = (n, pub) => costReason(state, n, pub);
  return [{ id: 'physician', label: 'Anlita en läkekunnig', description: 'Omvårdnad underlättar återhämtningen och minskar risken för komplikationer. Ingen garanti mot ärr.', cost: '20 familjesilver', stress: String(stressFor(actor, 'generous')), disabledReason: cost(20, false) }, { id: 'rest', label: 'Ordna vila och avlastning', description: 'Lindra belastningen och ge tid för återhämtning.', cost: '5 familjesilver', stress: '0', disabledReason: cost(5, false) }, { id: 'watch', label: 'Avvakta tillståndets förlopp', description: 'Ingen ny vård ordnas. Tillståndet följer kalendern; ett senare beslut kan fortfarande fattas.', cost: '0 silver', stress: '0', disabledReason: '' }];
}

function careClosedReason(state, story) {
  const patient = state.people[story.actorId]; const condition = patient?.healthConditions?.find((item) => item.id === story.conditionId);
  return !alive(patient) || !condition || !['active', 'recovering'].includes(condition.stage) || condition.treatment || patient.familyId !== controlledFamily(state)?.id ? 'Detta vårdbeslut är inte längre giltigt för ditt hushåll.' : '';
}

function treatPatient(state, story, choiceId, events, { spend }) {
  const patient = state.people[story.actorId];
  if (!alive(patient)) throw new Error('Personen lever inte eller saknas.');
  if (patient.familyId !== controlledFamily(state)?.id) throw new Error('Familjebandet ger inte kontroll över denna persons beslut.');
  if (choiceId !== 'watch') { const carer = spend(choiceId === 'physician' ? 20 : 5, false, choiceId === 'physician' ? 'generous' : 'duty'); treatCondition(state, patient, story.conditionId, choiceId, carer.id, events); }
}

function officePromiseChoices(state) {
  const controller = canRule(state); const actor = activeRepresentative(state); const cost = (n, pub) => costReason(state, n, pub);
  return controller ? [{ id: 'promise', label: 'Ge ett bindande löfte', description: 'Namar får stöd nu; ämbetskravet återkommer om tre år.', cost: '0 silver', stress: '0', disabledReason: '' }, { id: 'compensate', label: 'Betala för tjänsten', description: '30 silver ersätter ett framtida ämbete.', cost: '30 silver ur statskassan', stress: String(stressFor(actor, 'generous')), disabledReason: cost(30, true) }, { id: 'refuse', label: 'Avvisa kravet', description: 'Familjen minns förödmjukelsen och dess stöd sjunker.', cost: '0 silver', stress: String(stressFor(actor, 'cruel')), disabledReason: '' }] : [{ id: 'support', label: 'Stöd familjens krav', description: 'Bygg en politisk förbindelse och öka familjens inflytande.', cost: '10 silver', stress: '0', disabledReason: cost(10, false) }, { id: 'observe', label: 'Avvakta rådets beslut', description: 'Rikets ledning avgör frågan.', cost: '0 silver', stress: '0', disabledReason: '' }];
}

function promiseDueChoices(state, story) {
  const controller = canRule(state); const actor = activeRepresentative(state); const cost = (n, pub) => costReason(state, n, pub);
  return controller ? [{ id: 'honor', label: 'Uppfyll löftet', description: 'En behörig medlem av familjen får det utlovade ämbetet.', cost: '10 silver', stress: '0', disabledReason: cost(10, true) || regencyVeto(state, 'appoint') || (!familyMembers(state, story.familyId).some((p) => adult(state, p)) ? 'Ingen behörig kandidat finns.' : '') }, { id: 'settle', label: 'Förhandla om ersättning', description: 'Betala 35 silver och avsluta kravet.', cost: '35 silver', stress: String(stressFor(actor, 'generous')), disabledReason: cost(35, true) }, { id: 'break', label: 'Bryt löftet', description: 'Familjen och berörda personer minns sveket. Det kan återkomma i nästa generation.', cost: '0 silver', stress: String(stressFor(actor, 'betrayal')), disabledReason: '' }] : [{ id: 'advocate', label: 'Driv familjens sak', description: 'Samla inflytande genom att påminna om löftet.', cost: '10 silver', stress: '0', disabledReason: cost(10, false) }, { id: 'observe', label: 'Låt rådet avgöra', description: 'Härskarens personlighet och stöd avgör svaret.', cost: '0 silver', stress: '0', disabledReason: '' }];
}

// The office a promise names and the family member who would take it, with the reason it cannot be kept now, or ''.
function promisedAppointment(state, story) {
  const office = state.offices[story.officeId];
  const eligible = familyMembers(state, story.familyId).filter((person) => adult(state, person) && !state.families[person.familyId].exiled && !isImprisoned(state, person.id) && !rulerBarred(state, office, person));
  const candidate = eligible.find((person) => person.id === story.actorId) || byAge(state, eligible)[0];
  const reason = royalDecisionReason(state, 'appoint') || (!office || office.kind === 'ruler' ? 'Löftet saknar ett giltigt förvaltningsämbete.' : !candidate ? 'Familjen saknar en behörig kandidat till ämbetet.' : office.holderId === candidate.id ? 'Kandidaten innehar redan det utlovade ämbetet.' : '');
  return { office, candidate, reason };
}

// What the realm's executive decides on a promise while the player holds no ruler's mandate, with the reason that blocks it, or ''.
function npcPromiseDecision(state, story) {
  const executive = realmExecutive(state);
  const unavailable = royalDecisionReason(state);
  if (unavailable) return { decision: null, reason: unavailable };
  if (story.type === 'office_promise') {
    const decision = has(executive, 'dutiful') || has(executive, 'compassionate') ? 'promise' : 'refuse';
    return { decision, reason: decision === 'promise' ? royalDecisionReason(state, 'appoint') : '' };
  }
  const decision = has(executive, 'dutiful') && state.realm.treasury >= 10 ? 'honor' : state.realm.treasury >= 35 && has(executive, 'compassionate') ? 'settle' : 'break';
  return { decision, reason: decision === 'honor' ? promisedAppointment(state, story).reason : '' };
}

// A promise row's choices as the player sees them: without a ruler's mandate the realm's executive decides, and a promise that cannot be kept now may wait a year.
function promiseChoices(raw) {
  return (state, story) => {
    const choices = raw(state, story);
    const npc = !canRule(state);
    const reason = npc ? npcPromiseDecision(state, story).reason : '';
    for (const choice of choices) {
      if (npc) {
        choice.disabledReason = reason || choice.disabledReason;
        if (choice.id === 'observe') choice.description = 'Den behöriga härskaren eller regenten avgör frågan enligt sitt mandat.';
      }
      if (choice.id === 'honor') choice.disabledReason ||= promisedAppointment(state, story).reason;
    }
    if (reason || choices.some((choice) => choice.id === 'honor' && choice.disabledReason)) choices.push({ id: 'defer', label: 'Skjut upp frågan', description: 'Behåll ärendet och ta upp det igen om ett år. Ingen kassa belastas.', cost: '0 silver', stress: '0', disabledReason: '' });
    return choices;
  };
}

// A deferred promise waits a year without a choice entry, and refreshCases reopens it on its due date.
function deferrable(apply) {
  return (state, story, choiceId, events, ctx) => {
    if (choiceId !== 'defer') return apply(state, story, choiceId, events, ctx);
    story.status = 'waiting'; story.dueAt = addGameMonths(state.date, 12);
    logEvent(state, events, 'story_deferred', story.title, ctx.choice.description, [story.actorId, ctx.actor?.id]);
    return DEFERRED;
  };
}

function applyOfficePromise(state, story, choiceId, events, { spend }) {
  const leader = realmExecutive(state); const fam = state.families[story.familyId];
  const promiseSource = { ...story }; delete promiseSource.reopenedAt;
  if (choiceId === 'promise') { fam.grievance = clamp(fam.grievance + 10, -40, 40); const m = remember(state, 'promise', 'Löfte om guvernörsämbete', [leader?.id, story.actorId], { familyIds: [fam.id], officeId: story.officeId }); state.stories.push({ ...promiseSource, id: nextId(state, 'story'), type: 'promise_due', title: 'Ett ämbete har utlovats', description: 'Familjen väntar på att det bindande löftet ska infrias.', createdAt: state.date, dueAt: addGameMonths(state.date, 36), status: 'waiting', causeId: m.id }); opinionCause(state, story.actorId, leader?.id, 15, 'Ett bindande löfte', m.id); }
  if (choiceId === 'compensate') { spend(30, true, 'generous'); fam.treasury += 30; fam.grievance = clamp(fam.grievance + 8, -40, 40); }
  if (choiceId === 'refuse') { spend(0, true, 'cruel'); fam.grievance = clamp(fam.grievance - 10, -40, 40); const m = remember(state, 'insult', 'Kravet avvisades offentligt', [story.actorId, leader?.id]); opinionCause(state, story.actorId, leader?.id, -20, 'Avvisat krav', m.id); }
  if (choiceId === 'support') { spend(10, false); controlledFamily(state).influence += 6; fam.grievance += 3; }
  if (choiceId === 'observe' || choiceId === 'support') { const promise = npcPromiseDecision(state, story).decision === 'promise'; if (promise) { const m = remember(state, 'promise', 'Rikets företrädare lovade ett ämbete', [leader.id, story.actorId], { familyIds: [fam.id], officeId: story.officeId }); state.stories.push({ ...promiseSource, id: nextId(state, 'story'), type: 'promise_due', title: 'Löftet ska infrias', createdAt: state.date, dueAt: addGameMonths(state.date, 36), status: 'waiting', causeId: m.id }); } else fam.grievance -= 8; }
}

function applyPromiseDue(state, story, choiceId, events, { spend, assignOffice }) {
  const leader = realmExecutive(state); const fam = state.families[story.familyId];
  let decision = choiceId;
  if (choiceId === 'observe' || choiceId === 'advocate') { decision = npcPromiseDecision(state, story).decision; if (choiceId === 'advocate') { spend(10, false); controlledFamily(state).influence += 8; } }
  if (decision === 'honor') { const { office, candidate, reason } = promisedAppointment(state, story); if (reason) throw new Error(reason); if (choiceId === decision) spend(10, true); else state.realm.treasury -= 10; assignOffice(office, candidate, events, 'Ett tidigare löfte uppfylls'); consumeRoyalConsent(state, 'appoint'); fam.grievance = clamp(fam.grievance + 15, -40, 40); remember(state, 'promise_kept', 'Familjens löfte uppfylldes', [leader?.id, candidate?.id], { causeId: story.causeId, familyIds: [fam.id] }); }
  if (decision === 'settle') { if (choiceId === decision) spend(35, true, 'generous'); else state.realm.treasury -= 35; fam.treasury += 35; fam.grievance = clamp(fam.grievance + 7, -40, 40); remember(state, 'settlement', 'Löftet omförhandlades', [leader?.id, fam.headId], { causeId: story.causeId, familyIds: [fam.id] }); }
  if (decision === 'break') { if (choiceId === decision) spend(0, true, 'betrayal'); fam.grievance = clamp(fam.grievance - 22, -40, 40); const m = remember(state, 'betrayal', 'Ett bindande löfte bröts', [leader?.id, story.actorId], { causeId: story.causeId, familyIds: [fam.id] }); for (const p of familyMembers(state, fam.id).filter((p) => adult(state, p))) opinionCause(state, p.id, leader?.id, -30, 'Brutet familjelöfte', m.id, 12); if (story.type !== 'legacy_claim') state.stories.push({ id: nextId(state, 'story'), type: 'legacy_claim', title: 'Nästa generation kräver upprättelse', description: 'Familjen återkommer till det brutna löftet. Rätten och minnet överlevde de ursprungliga deltagarna.', familyId: fam.id, actorId: fam.headId, targetId: leader?.id, officeId: story.officeId, createdAt: state.date, dueAt: addGameMonths(state.date, 144), status: 'waiting', causeId: m.id, knownBy: 'public' }); }
}

const promiseClosedReason = (state, story) => (story.familyId && !familyMembers(state, story.familyId).length ? 'Familjen saknar en giltig företrädare.' : '');

// A promise outlives its holder: the family head takes it over, and a deferred promise reopens on its due date to the ruler of the day.
function keepPromise(state, story, events) {
  if (!story.familyId) return;
  if (!alive(state.people[story.actorId])) { story.originalActorId ||= story.actorId; story.actorId = state.families[story.familyId].headId; }
  if (story.status === 'waiting' && compareGameDates(story.dueAt, state.date) <= 0) {
    story.status = 'open'; story.reopenedAt = state.date; story.targetId = rulerOf(state)?.id;
    logEvent(state, events, 'story', story.title, story.description, [story.actorId, story.targetId]);
  }
}

function crisisChoices(state) {
  const cost = (n, pub) => costReason(state, n, pub);
  return [{ id: 'rest', label: 'Dra dig tillbaka för återhämtning', description: 'Minska stress med 40 och avstå årets återstående handlingar.', cost: '0 silver', stress: '−40', disabledReason: '' }, { id: 'support', label: 'Sök stöd i hushållet', description: 'Minska stress med 25 och förbättra en familjerelation.', cost: '15 silver', stress: '−25', disabledReason: cost(15, false) }, { id: 'endure', label: 'Fortsätt under belastning', description: 'Behåll handlingsutrymmet men förlora hälsa.', cost: '0 silver', stress: '+5', disabledReason: '' }];
}

function applyCrisis(state, story, choiceId, events, { spend }) {
  const person = state.people[story.actorId]; if (alive(person)) { if (choiceId === 'rest') { person.stress = Math.max(0, person.stress - 40); state.actionPoints = 0; } if (choiceId === 'support') { spend(15, false); person.stress = Math.max(0, person.stress - 25); } if (choiceId === 'endure') { person.health = Math.max(1, person.health - 12); person.stress = clamp(person.stress + 5, 0, 200); } }
}

function coupChoices(state) {
  const controller = canRule(state); const actor = activeRepresentative(state); const cost = (n, pub) => costReason(state, n, pub);
  return controller ? [{ id: 'negotiate', label: 'Förhandla om makten', description: 'En eftergift kostar 45 silver men kan förhindra en kupp.', cost: '45 silver', stress: String(stressFor(actor, 'surrender')), disabledReason: cost(45, true) }, { id: 'resist', label: 'Försvara ämbetet', description: 'Utgången beror på faktisk militär beredskap, familjestöd och legitimitet.', cost: '0 silver', stress: String(stressFor(actor, 'risky')), disabledReason: '' }, { id: 'yield', label: 'Överlåt tronen', description: 'Riksläget följer den nya ledaren. Familjeläget behåller familjen och dess egendom.', cost: '0 silver', stress: String(stressFor(actor, 'surrender')), disabledReason: '' }] : [{ id: 'back', label: 'Stöd utmanaren', description: 'Kosta på en allierad och stärk familjens nätverk.', cost: '20 silver', stress: '0', disabledReason: cost(20, false) }, { id: 'observe', label: 'Avvakta utgången', description: 'De inblandades makt avgör striden.', cost: '0 silver', stress: '0', disabledReason: '' }];
}

function applyCoup(state, story, choiceId, events, { spend, crown, militaryReadiness }) {
  const leader = rulerOf(state); const fam = state.families[story.familyId];
  const challenger = alive(state.people[story.actorId]) ? state.people[story.actorId] : state.people[fam?.headId]; if (alive(challenger)) { if (choiceId === 'negotiate') { spend(45, true, 'surrender'); state.families[challenger.familyId].treasury += 45; state.families[challenger.familyId].grievance += 18; } else { if (choiceId === 'back') { spend(20, false); controlledFamily(state).influence += 10; } if (choiceId === 'yield') spend(0, true, 'surrender'); if (choiceId === 'resist') spend(0, true, 'risky'); const defense = militaryReadiness() + state.realm.legitimacy * 0.4; const attack = state.families[challenger.familyId].influence + challenger.skills.command * 3 + (choiceId === 'back' ? 15 : 0); if (choiceId === 'yield' || attack > defense) crown(challenger, events, 'En maktkamp förändrar rikets ledning', 35, false); else { state.families[challenger.familyId].influence = Math.max(10, state.families[challenger.familyId].influence - 20); challenger.stress = clamp(challenger.stress + 20, 0, 200); logEvent(state, events, 'coup_defeated', 'Maktövertagandet avvärjs', `${challenger.name} saknade tillräckligt stöd och militär styrka.`, [challenger.id, leader?.id]); } } }
}

const coupClosedReason = (state, story) => (!alive(state.people[story.actorId]) ? 'Utmanaren har avlidit; familjens maktbas består.' : story.actorId === state.offices.ruler.holderId ? 'Utmanaren innehar redan härskarämbetet.' : '');

function discoveryChoices() {
  return [{ id: 'expose', label: 'Avslöja planen', description: 'Planens mål får veta vem som agerat och reagerar på sanningen.', cost: '0 silver', stress: '0', disabledReason: '' }, { id: 'keep', label: 'Behåll kunskapen', description: 'Hemligheten förblir känd endast av de invigda.', cost: '0 silver', stress: '0', disabledReason: '' }];
}

function applyDiscovery(state, story, choiceId) {
  if (choiceId !== 'expose') return;
  const hidden = state.memories.find((m) => m.id === story.causeId); if (hidden) { hidden.knownBy = 'public'; const plot = plotSecretFor(state, hidden.id); if (plot) exposeSecret(state, plot.id); opinionCause(state, hidden.participants[1], hidden.participants[0], -25, 'Avslöjad plan', hidden.id); remember(state, 'discovery', 'En hemlig plan avslöjades', hidden.participants, { causeId: hidden.id }); }
}

const actorLog = (story) => [story.actorId];
const PROMISE_ROW = Object.freeze({ refresh: refreshCases, closedReason: promiseClosedReason, closedLog: () => [], keep: keepPromise,
  lapsesAtDue: 'waiting', stopsAdvance: null, closesWithRealm: true, promise: true, staleChoices: DEFAULT_STALE });
const COURT_ROW = Object.freeze({ choices: (state, story, ctx) => courtStoryChoices(state, story, ctx),
  resolve: settled((state, story, choiceId, events, ctx) => resolveCourtStory(state, story, choiceId, events, ctx)),
  refresh: refreshCourt, closedReason: (state, story, ctx) => courtClosedReason(state, story, ctx),
  lapsesAtDue: 'open', stopsAdvance: 'character-story', closesWithRealm: true, promise: false, staleChoices: DEFAULT_STALE });

// One row per story type. Row order carries no meaning: REFRESH_PASSES fixes the order of the passes.
export const STORY_TYPES = Object.freeze({
  event_chain: Object.freeze({ choices: (state, story, ctx) => eventChainChoices(state, story, ctx.chainContext()),
    resolve: (state, story, choiceId, events, ctx) => resolveEventChain(state, story, choiceId, events, ctx.chainContext()),
    refresh: refreshChains, closedReason: (state, story, ctx) => eventChainClosedReason(state, story, ctx.chainContext()),
    lapsesAtDue: 'open', stopsAdvance: 'character-story', closesWithRealm: false, promise: false, staleChoices: null }),
  character_event: Object.freeze({ choices: (state, story, ctx) => directedStoryChoices(state, story, ctx.storyContext()),
    resolve: settled((state, story, choiceId, events, ctx) => resolveDirectedStory(state, story, choiceId, ctx.storyContext(), ctx.automatic), (state, story, ctx) => ctx.storyContext(story.eventType).actor),
    refresh: refreshDirected, closedReason: (state, story, ctx) => directedStoryInvalidReason(state, story, ctx.storyContext()),
    lapsesAtDue: 'open', stopsAdvance: 'character-story', closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  health_care: Object.freeze({ choices: careChoices, resolve: settled(treatPatient, (state) => householdRepresentative(state)),
    refresh: refreshCases, closedReason: careClosedReason, closedLog: null,
    lapsesAtDue: null, stopsAdvance: 'health-care', closesWithRealm: false, promise: false, staleChoices: CARE_STALE }),
  office_promise: Object.freeze({ ...PROMISE_ROW, choices: promiseChoices(officePromiseChoices), resolve: settled(deferrable(applyOfficePromise)) }),
  promise_due: Object.freeze({ ...PROMISE_ROW, choices: promiseChoices(promiseDueChoices), resolve: settled(deferrable(applyPromiseDue)) }),
  legacy_claim: Object.freeze({ ...PROMISE_ROW, choices: promiseChoices(promiseDueChoices), resolve: settled(deferrable(applyPromiseDue)) }),
  stress_crisis: Object.freeze({ choices: crisisChoices, resolve: settled(applyCrisis),
    refresh: refreshCases, closedReason: (state, story) => (alive(state.people[story.actorId]) ? '' : 'Personens liv har avslutats.'), closedLog: null,
    lapsesAtDue: null, stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  coup: Object.freeze({ choices: coupChoices, resolve: settled(applyCoup),
    refresh: refreshCases, closedReason: coupClosedReason, closedLog: actorLog,
    lapsesAtDue: null, stopsAdvance: null, closesWithRealm: true, promise: false, staleChoices: DEFAULT_STALE }),
  discovery: Object.freeze({ choices: discoveryChoices, resolve: settled(applyDiscovery),
    refresh: refreshCases, closedReason: () => '', closedLog: null,
    lapsesAtDue: null, stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  punish_crime: Object.freeze({ choices: (state, story) => punishCrimeChoices(state, story, { controller: canRule(state) }),
    resolve: settled((state, story, choiceId, events, ctx) => resolvePunishment(state, story, choiceId, ctx, events)),
    refresh: refreshCases, closedReason: punishCrimeClosedReason, closedLog: actorLog,
    lapsesAtDue: 'open', stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  ransom_offer: Object.freeze({ choices: (state, story) => ransomChoices(state, story, { controller: canRule(state) }),
    resolve: settled((state, story, choiceId, events) => resolveRansom(state, story, choiceId, events)),
    refresh: refreshCases, closedReason: ransomClosedReason, closedLog: actorLog,
    lapsesAtDue: 'open', stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  plot_uncovered: Object.freeze({ choices: plotUncoveredChoices,
    resolve: settled((state, story, choiceId, events, ctx) => resolvePlotUncovered(state, story, choiceId, ctx, events)),
    refresh: refreshCases, closedReason: plotUncoveredClosedReason, closedLog: actorLog,
    lapsesAtDue: 'open', stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE }),
  ...Object.fromEntries(COURT_STORY_TYPES.map((type) => [type, COURT_ROW])),
});

// A type the registry does not know, as an old save may hold: it can only be acknowledged, and nothing else touches it.
const UNKNOWN_TYPE = Object.freeze({ choices: () => [{ id: 'acknowledge', label: 'Noterat', description: 'Följden läggs till i historiken.', cost: '0 silver', stress: '0', disabledReason: '' }],
  resolve: settled(() => {}), refresh: null, closedReason: () => '', lapsesAtDue: null, stopsAdvance: null, closesWithRealm: false, promise: false, staleChoices: DEFAULT_STALE });
// The refresh passes in the order they run: chains, directed stories, the cases, the court. Every row's `refresh` is one of them.
// The court pass runs last: a forced abdication there crowns, and refreshStories in index.js then runs every pass again.
export const REFRESH_PASSES = Object.freeze([refreshChains, refreshDirected, refreshCases, refreshCourt]);

/** The row of a story's type. */
export function storyTypeOf(story) {
  return Object.hasOwn(STORY_TYPES, story.type) ? STORY_TYPES[story.type] : UNKNOWN_TYPE;
}

/** Whether the story is an office promise, whose reopening date normalization checks. */
export function isPromiseStory(story) {
  return storyTypeOf(story).promise;
}

/** The interruption a newly opened story of this type gives a longer advance: 'health-care', 'character-story' or null. The caller decides what counts as new. */
export function storyStopsAdvance(story) {
  return storyTypeOf(story).stopsAdvance;
}

/** The due dates that are calendar steps of their own, so that a long jump closes, expires or reopens a story on the same day as monthly stepping. */
export function storyLapseDates(state) {
  return state.stories.filter((story) => storyTypeOf(story).lapsesAtDue === story.status).map((story) => story.dueAt);
}

/** The choices of a story. Reads only. */
export function storyTypeChoices(state, story, ctx) {
  return storyTypeOf(story).choices(state, story, ctx);
}

/** Applies a choice to an open story; resolveStory in storyTypeContext.js has checked that it is open. */
export function resolveStoryType(state, story, choiceId, events, ctx) {
  storyTypeOf(story).resolve(state, story, choiceId, events, ctx);
}

/** Runs every refresh pass once, in the order of REFRESH_PASSES. */
export function refreshStoryTypes(state, events, ctx) {
  for (const pass of REFRESH_PASSES) pass(state, events, ctx);
}

/** The choice an open story takes when it has waited two years: `defer`, else the first of its row's stale choices it offers, else its first open choice. null leaves it open. Reads only. */
export function staleChoice(state, story, ctx) {
  const fallbacks = storyTypeOf(story).staleChoices;
  if (!fallbacks) return null;
  const choices = storyTypeChoices(state, story, ctx).filter((choice) => !choice.disabledReason);
  return (choices.find((choice) => choice.id === 'defer') || choices.find((choice) => fallbacks.includes(choice.id)) || choices[0])?.id ?? null;
}
