import { isAdultCharacter } from './characterCapacity.js';
import { advisorFor } from './council.js';
import { dreadRows } from './dread.js';
import { getPersonalOpinion } from './ledger.js';
import { feastRows } from './occasions.js';
import { activeRepresentative, canRule, controlledFamily, householdRepresentative } from './representation.js';

// The contexts estimateAction reads (actionOdds.js): who may be ordered, which wallets pay, who advises, and the
// situation rows. The player's context follows the Företrädare rules; an NPC's context orders only the NPC.
// resolveAttempt and the scheme steps take the context as an argument, so an NPC intent and a player attempt
// run through the same code. Nothing here draws randomness or writes to the state.

const values = (map) => Object.values(map || {});
const alive = (person) => Boolean(person && !person.diedAt);

// Orders follow spec 5.8: the household representative, a living adult of the controlled family, or an office holder while the representative can rule. The wallets are the accounts charge() debits.
/** The player's context. */
export function actionContext(state) {
  const representative = householdRepresentative(state), family = controlledFamily(state), ruling = canRule(state);
  const canOrder = (id) => {
    const person = Object.hasOwn(state.people, id) ? state.people[id] : null;
    if (!alive(person) || !isAdultCharacter(person, state.date)) return false;
    if (person.id === representative?.id || person.familyId === family?.id) return true;
    return ruling && values(state.offices).some((office) => office.kind !== 'ruler' && office.holderId === person.id);
  };
  const wallet = (kind) => kind === 'family' ? family?.treasury ?? 0 : kind === 'realm' && ruling ? state.realm.treasury : 0;
  // representativeId stays the household representative, who pays through charge(). activeRepresentativeId is the person the player acts through, who gives the orders: in realm mode the ruler or regent.
  // The crown's council advises only a player who rules.
  const advisor = ruling ? (entry) => advisorFor(state, entry.skill) : null;
  return { representativeId: representative?.id || null, activeRepresentativeId: activeRepresentative(state)?.id || null, playerControlled: true, canOrder, wallet, advisor, opinion: (fromId, toId) => getPersonalOpinion(state, fromId, toId),
    situation: (entry, actor, target, means) => { const feast = feastRows(state, entry, actor, target, means, family?.id ?? null); return { ...feast, success: [...feast.success, ...dreadRows(entry, target)] }; } };
}

// npc_intent: an NPC acts on its own account. It orders only itself, pays from its own family's treasury and is never under the player's orders (no refusal draw). The difficulty row compares targets with the person the player acts through.
/** The context of one NPC acting on its own account. */
export function npcActionContext(state, actorId) {
  const actor = Object.hasOwn(state.people, actorId) ? state.people[actorId] : null;
  const family = actor && Object.hasOwn(state.families, actor.familyId) ? state.families[actor.familyId] : null;
  return { ...actionContext(state), representativeId: activeRepresentative(state)?.id || null, playerControlled: false, advisor: null,
    canOrder: (id) => id === actorId, wallet: (kind) => kind === 'family' ? family?.treasury ?? 0 : 0,
    situation: (entry, person, target, means) => feastRows(state, entry, person, target, means) };
}
