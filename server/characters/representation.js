import { ARCHETYPES } from './content.js';
import { canExerciseMandate } from './characterCapacity.js';
import { consumeRegencyConsent, regencyVetoForRecord, royalRegency } from './governance.js';
import { isImprisoned } from './prisoners.js';
import { recordDeed } from './reign.js';

// Företrädare: who acts for the controlled house and the realm, who pays, and who can act at all.
// The household representative acts and pays for the controlled family; the realm executive (the ruler,
// or the regent during a minority or incapacity) acts and pays for the realm. A prisoner never acts for
// either (Phase 2). Nothing here draws randomness; only charge and consumeRoyalConsent write to the state.

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
const rounded = (value) => { const number = Math.round(value * 100) / 100; return number === 0 ? 0 : number; };
const alive = (person) => Boolean(person && !person.diedAt);
const has = (person, trait) => Boolean(person?.traits?.includes(trait));
// Tag, then trait, then the stress the trait adds to the tag.
const NATURE_COSTS = Object.freeze({
  cruel: Object.freeze({ just: 8 }),
  betrayal: Object.freeze({ honest: 12, just: 6 }),
  risky: Object.freeze({ craven: 12, paranoid: 6 }),
  surrender: Object.freeze({ brave: 8 }),
});
const FITTING_TRAIT = Object.freeze({ cruel: 'cruel', betrayal: 'deceitful' });

/** The holder of the ruler office, or null in an interregnum. */
export function rulerOf(state) { return state.people[state.offices.ruler?.holderId] || null; }

/** The capacity query: a living adult with an exercisable mandate who is not held prisoner. */
export function canAct(state, person) { return canExerciseMandate(person, state.date) && !isImprisoned(state, person.id); }

/** The house the player controls: the chosen family in family mode, the ruler's family in realm mode. */
export function controlledFamily(state) { return state.families[state.identity.mode === 'family' ? state.identity.familyId : rulerOf(state)?.familyId] || null; }

// An imprisoned capable head leaves the household without a representative, while a free guardian still acts for a head who could not act anyway.
/** The person who acts and pays for the controlled house: its head, or the head's guardian under an uncontested family regency. */
export function householdRepresentative(state) {
  const family = controlledFamily(state), principal = state.people[family?.headId];
  if (!alive(principal)) return null;
  if (canExerciseMandate(principal, state.date)) return isImprisoned(state, principal.id) ? null : principal;
  const record = state.regencies?.[`family:${family.id}`], guardian = state.people[family.guardianId];
  return record?.principalId === principal.id && record.regentId === guardian?.id && record.phase !== 'contested' && canAct(state, guardian) ? guardian : null;
}

/** The person who exercises the crown's mandate: the ruler, or the regent during a minority or incapacity. Null while the realm is gone, the handover is contested or nobody can act. */
export function realmExecutive(state) {
  const principal = rulerOf(state), record = royalRegency(state);
  if (!state.realm.alive || !alive(principal) || record?.phase === 'contested') return null;
  if (canExerciseMandate(principal, state.date) && !state.offices.ruler.regentId) return isImprisoned(state, principal.id) ? null : principal;
  const regent = ['minority', 'incapacity'].includes(record?.phase) ? state.people[record.regentId] : null;
  return canAct(state, regent) ? regent : null;
}

/** The person the player acts through: the realm executive in realm mode when there is one, otherwise the household representative. */
export function activeRepresentative(state) { return state.identity.mode === 'realm' ? realmExecutive(state) || householdRepresentative(state) : householdRepresentative(state); }

/** True when the player acts through the realm executive. In family mode the controlled head must hold the crown or the regency. */
export function canRule(state) { const actor = activeRepresentative(state); const executive = realmExecutive(state); const office = state.offices.ruler; if (state.identity.mode === 'family') { const ownHead = state.families[state.identity.familyId]?.headId; if (ownHead !== office.holderId && ownHead !== office.regentId) return false; } return Boolean(actor && executive && actor.id === executive.id); }

/** Why the crown cannot take a royal decision of this type now, or '' when it can. */
export function royalDecisionReason(state, type) {
  if (royalRegency(state)?.phase === 'contested') return 'Mandatöverlämningen är omstridd. Frågan kan tas upp igen när konflikten är löst.';
  if (!realmExecutive(state)) return 'Riket saknar en behörig vuxen företrädare. Frågan kan tas upp igen när mandatet är ordnat.';
  const record = royalRegency(state);
  return record ? regencyVetoForRecord(state, record, type) : '';
}

/** Uses up the regency council's consent to one royal decision of this type, if a regency rules. */
export function consumeRoyalConsent(state, type) { const record = royalRegency(state); if (record) consumeRegencyConsent(state, type, [record]); }

const PUBLIC_COMMANDS = new Set(['appoint', 'dismiss', 'banish', 'tax_policy', 'abdicate', 'recognize_claim', 'release_prisoner', 'execute_prisoner', 'reward_councillor', 'set_reign_goal', 'build_wonder', 'foreign_marriage', 'fabricate_claim', 'declare_war', 'make_peace', 'envoy_request', 'bribe_tribe', 'hire_tribe', 'crush_tribe', 'reform_faith', ...Object.values(ARCHETYPES).map((archetype) => archetype.action)]);
// Every command type with its own branch in handleCommand (index.js). attempt_action refuses these ids and points to the command instead.
const COMMAND_TYPES = new Set([...PUBLIC_COMMANDS, 'provide_care', 'rest', 'gift', 'exercise_office', 'educate', 'marry', 'adopt', 'build_estate', 'seek_office', 'build_support', 'press_claim', 'seek_patron', 'return_exile', 'livelihood', 'sell_estate', 'patronize_faith', 'seek_refuge', 'request_regent_consent', 'resolve_regency', 'resolve_story', 'abort_scheme', 'reinforce_scheme', 'hold_feast', 'converse_request', 'realm_effect', 'npc_intent']);

/** True for an id that is a command of its own rather than a catalogue action. */
export function isCommandAction(id) { return COMMAND_TYPES.has(id); }

/** Who acts for a command: the realm executive for the crown's public commands (and office work or patronage while the player rules), otherwise the household representative. */
export function commandActor(state, type) {
  return PUBLIC_COMMANDS.has(type) || (['patronize_faith', 'exercise_office'].includes(type) && canRule(state)) ? realmExecutive(state) : householdRepresentative(state);
}

/** The payer rule: public funds are paid by the realm executive from the realm treasury, everything else by the household representative from the controlled house. */
export function payer(state, publicFunds) { return publicFunds ? { actor: realmExecutive(state), account: state.realm } : { actor: householdRepresentative(state), account: controlledFamily(state) }; }

/** Whether the deed comes naturally to the person, who then pays no stress for it. */
export const fitsNature = (person, tag) => has(person, FITTING_TRAIT[tag]);

/** The stress a person's nature adds to a deed's tag. */
export function natureStress(person, tag) {
  return Object.entries(NATURE_COSTS[tag] ?? {}).reduce((sum, [trait, cost]) => (has(person, trait) ? sum + cost : sum), 0);
}

/** The stress a person takes from a decision of this tag, 0 when it fits their nature. */
export function stressFor(person, tag) { const costs = { cruel: (has(person, 'compassionate') ? 28 : 7) + (has(person, 'dutiful') ? 8 : 0), betrayal: (has(person, 'dutiful') ? 28 : 8) + (has(person, 'compassionate') ? 10 : 0), generous: has(person, 'greedy') ? 14 : 0, risky: has(person, 'cautious') ? 18 : 4, surrender: has(person, 'ambitious') ? 24 : 6, duty: has(person, 'dutiful') ? 0 : 3 }; return fitsNature(person, tag) ? 0 : (costs[tag] || 0) + natureStress(person, tag); }

/** Pays for a player decision through the payer rule: silver from the account, orders from the year, stress on the actor. Throws a Swedish sentence and changes nothing when the payer cannot pay. Returns the actor. */
export function charge(state, amount, { publicFunds = false, orders = 1, tag = 'duty' } = {}) {
  const { actor, account } = payer(state, publicFunds);
  if (!canAct(state, actor)) throw new Error(publicFunds ? 'Riket saknar en handlingsförmögen företrädare.' : 'Familjen saknar en handlingsförmögen företrädare.');
  if (!account) throw new Error('Ingen behörig resursägare finns.');
  if (publicFunds && !canRule(state)) throw new Error('Familjen saknar rätt att använda statskassan.');
  if (state.actionPoints < orders) throw new Error('Årets handlingsutrymme är slut. För tiden framåt.');
  if (account.treasury < amount) throw new Error(`Det behövs ${amount} silver; tillgängligt ${Math.floor(account.treasury)}.`);
  account.treasury = rounded(account.treasury - amount); state.actionPoints -= orders; actor.stress = clamp(actor.stress + stressFor(actor, tag), 0, 200);
  if (actor.id === state.reign.rulerId) recordDeed(state, tag);
  return actor;
}

/** Pays a story choice and returns the payer. A choice the engine makes on its own (`automatic`) takes the silver from the payer rule's account once the payer can act; a player's choice goes through charge with no order. */
export function payStory(state, amount, publicFunds, tag = 'duty', automatic = false) {
  if (!automatic) return charge(state, amount, { publicFunds, orders: 0, tag });
  const { actor, account } = payer(state, publicFunds);
  if (!canAct(state, actor)) throw new Error('Beslutet saknar en handlingsförmögen företrädare.');
  if (account.treasury < amount) throw new Error('Otillräckliga medel.');
  account.treasury -= amount;
  return actor;
}
