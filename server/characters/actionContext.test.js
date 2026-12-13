import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacterSystem } from './index.js';
import { actionContext, npcActionContext } from './actionContext.js';

// Seed 321 opens in realm mode: Arel (person-0-0) rules and heads the controlled house Arel; person-2-2 is chancellor and
// person-1-2 of house Namar is general, so the ruler orders both. person-1-3 of house Namar holds no office.
const RULER = 'person-0-0';
const CHILD = 'person-0-5';
const KIN = 'person-0-2';
const CHANCELLOR = 'person-2-2';
const GENERAL = 'person-1-2';
const STRANGER = 'person-1-3';

const fresh = () => createCharacterSystem({ seed: 321 });

test('the player context orders the own house and office holders, and pays from the accounts charge debits', () => {
  const state = fresh(), ruler = state.people[RULER], ctx = actionContext(state);
  assert.equal(ctx.playerControlled, true);
  assert.equal(ctx.representativeId, RULER);
  assert.equal(ctx.activeRepresentativeId, RULER);
  assert.deepEqual([KIN, CHANCELLOR, GENERAL, STRANGER, CHILD].map(ctx.canOrder), [true, true, true, false, false]);
  assert.equal(ctx.wallet('family'), state.families[ruler.familyId].treasury);
  assert.equal(ctx.wallet('realm'), state.realm.treasury);
});

test('an NPC context orders only its own actor and pays from its own house', () => {
  const state = fresh(), stranger = state.people[STRANGER], ctx = npcActionContext(state, STRANGER);
  assert.equal(ctx.playerControlled, false);
  assert.equal(ctx.advisor, null);
  assert.deepEqual([STRANGER, KIN, RULER].map(ctx.canOrder), [true, false, false]);
  assert.equal(ctx.wallet('family'), state.families[stranger.familyId].treasury);
  assert.equal(ctx.wallet('realm'), 0);
});
