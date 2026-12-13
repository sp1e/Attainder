import test from 'node:test';
import assert from 'node:assert/strict';
import { actionHooks, createCharacterSystem } from './index.js';
import { activeRepresentative, canAct, canRule, charge, controlledFamily, householdRepresentative, payer, realmExecutive, rulerOf, stressFor } from './representation.js';
import { imprisonPerson, isFree } from './prisoners.js';
import { addGameMonths } from '../gameDates.js';

// Seed 321 opens in realm mode: Arel (person-0-0) rules and heads the controlled house Arel. Its family game plays
// house Namar.
const RULER = 'person-0-0';
const CHILD = 'person-0-5';
const KIN = 'person-0-2';
const STRANGER = 'person-1-2';
const NAMAR_KIN = 'person-1-1';

const fresh = () => createCharacterSystem({ seed: 321 });
const familyGame = () => createCharacterSystem({ seed: 321, mode: 'family', familyId: 'family-namar' });
const imprison = (state, personId, captorFamilyId = 'family-namar') => imprisonPerson(state, personId, captorFamilyId, [], actionHooks(state));
// A representative cannot be taken prisoner, so the family game holds a capable adult of Namar and then makes him head.
const heldHead = () => { const state = familyGame(); imprison(state, NAMAR_KIN, 'family-arel'); state.families['family-namar'].headId = NAMAR_KIN; return state; };

test('the ruler of a fresh realm acts, pays and rules for the realm and the household', () => {
  const state = fresh(), ruler = state.people[RULER];
  assert.equal(rulerOf(state), ruler);
  assert.equal(controlledFamily(state), state.families[ruler.familyId]);
  assert.equal(householdRepresentative(state), ruler);
  assert.equal(realmExecutive(state), ruler);
  assert.equal(activeRepresentative(state), ruler);
  assert.equal(canRule(state), true);
});

test('canAct asks for a living, capable, free adult', () => {
  const state = fresh();
  assert.equal(canAct(state, state.people[RULER]), true);
  assert.equal(canAct(state, null), false, 'nobody');
  assert.equal(canAct(state, state.people[CHILD]), false, 'a child');
  state.people[KIN].diedAt = state.date;
  assert.equal(canAct(state, state.people[KIN]), false, 'the dead');
  imprison(state, STRANGER);
  assert.equal(canAct(state, state.people[STRANGER]), false, 'a prisoner');
});

test('canAct refuses a living, free adult with an active severity-3 condition, which isFree lets through', () => {
  const state = fresh(), ruler = state.people[RULER];
  ruler.healthConditions.push({ id: 'representation-fever', kind: 'fever', severity: 3, stage: 'active', startedAt: state.date, nextTransitionAt: addGameMonths(state.date, 1), nextExposureAt: null,
    stageHistory: [{ stage: 'active', date: state.date }], treatment: null, causeId: null, sourceKind: 'calendar', relatedPersonId: null, scarRoll: 0.99, outcomeRoll: 0.99, endedAt: null });
  assert.ok(isFree(state, ruler), 'alive and out of prison');
  assert.equal(canAct(state, ruler), false, 'incapacitated');
});

test('an imprisoned head leaves the household without a representative', () => {
  const state = heldHead();
  assert.equal(householdRepresentative(state), null, 'no guardian stands in for a capable head who is held');
  assert.equal(activeRepresentative(state), null);
  assert.equal(canRule(state), false);
});

test('payer names who pays and from which account', () => {
  const state = fresh(), ruler = state.people[RULER];
  const realm = payer(state, true), household = payer(state, false);
  assert.equal(realm.actor, ruler);
  assert.equal(realm.account, state.realm);
  assert.equal(household.actor, ruler);
  assert.equal(household.account, state.families[ruler.familyId]);
  const family = heldHead();
  assert.deepEqual(payer(family, false), { actor: null, account: family.families['family-namar'] });
  assert.deepEqual(payer(family, true), { actor: family.people[RULER], account: family.realm }, 'the crown still pays for itself');
});

test('charge debits the payer account, the orders and the actor stress', () => {
  const state = fresh(), ruler = state.people[RULER];
  const before = { treasury: state.realm.treasury, family: state.families[ruler.familyId].treasury, orders: state.actionPoints, stress: ruler.stress };
  assert.equal(charge(state, 10, { publicFunds: true, tag: 'cruel' }), ruler);
  assert.equal(state.realm.treasury, before.treasury - 10);
  assert.equal(state.families[ruler.familyId].treasury, before.family);
  assert.equal(state.actionPoints, before.orders - 1);
  assert.equal(ruler.stress, before.stress + stressFor(ruler, 'cruel'));
  charge(state, 5, { orders: 0 });
  assert.equal(state.families[ruler.familyId].treasury, before.family - 5);
  assert.equal(state.actionPoints, before.orders - 1, 'no order spent');
});

test('charge refuses when the payer cannot act', () => {
  const family = heldHead();
  assert.throws(() => charge(family, 1), { message: 'Familjen saknar en handlingsförmögen företrädare.' });
  const realm = fresh();
  realm.people[RULER].diedAt = realm.date;
  assert.throws(() => charge(realm, 1, { publicFunds: true }), { message: 'Riket saknar en handlingsförmögen företrädare.' });
});
