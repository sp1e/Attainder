// The Succession module (server/characters/succession.js): the candidate order under all four laws, the successor at a
// ruler's death, the election from outside the court, the legal claim and the law reform cycle. The tests ask the module
// directly and run no death: a person who must be gone gets a death date and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { actionHooks, createCharacterSystem, getCharacterAge, getCharacterPresentation, getSuccessionForecast } from './index.js';
import { SUCCESSION_LAWS } from './content.js';
import { refreshLegalClaims } from './governance.js';
import { rulerOf } from './representation.js';
import { deathSuccession, electionForecast, nextSuccessionLaw, reconcileLegalPosition, rulerCandidates } from './succession.js';

// The demo court: Arel rules with his wife Iset; their daughter Sera (28) is the heir, with her husband Tarek and their
// children Mira (10) and Neri (6). Namar heads the second house; his son Kelan is 28.
const AREL = 'person-0-0', SERA = 'person-0-2', MIRA = 'person-0-4', NAMAR = 'person-1-0', KELAN = 'person-1-2';
const court = (law) => { const state = createCharacterSystem({ seed: 11 }); state.realm.successionLaw = law; return state; };
const ids = (people) => people.map((person) => person.id);
const ifRulerDied = (state) => { const ruler = rulerOf(state); return deathSuccession(state, ruler, { excludedIds: [ruler.id] }); };

test('the candidate order under each law is the order the succession panel shows', () => {
  for (const law of SUCCESSION_LAWS) {
    const state = court(law);
    assert.deepEqual(ids(rulerCandidates(state)).slice(0, 8), getCharacterPresentation(state).succession.candidates.map((c) => c.id), law);
  }
});

test('merit ranks adults by diplomacy and stewardship, with a tenth of their family support on top', () => {
  const state = court('merit');
  for (const person of Object.values(state.people)) Object.assign(person.skills, { diplomacy: 0, stewardship: 0 });
  Object.assign(state.people[KELAN].skills, { diplomacy: 20, stewardship: 20 });
  Object.assign(state.people[NAMAR].skills, { diplomacy: 20, stewardship: 0 });
  const order = rulerCandidates(state);
  assert.deepEqual(ids(order).slice(0, 2), [KELAN, NAMAR]);
  assert.ok(order.every((person) => getCharacterAge(person, state.date) >= 18), 'minors never stand under merit');
  assert.ok(!ids(order).includes(AREL), 'the ruler is not his own successor');
});

test('the successor if the ruler died today is the forecast\'s, and asking changes nothing and draws nothing', () => {
  for (const law of SUCCESSION_LAWS) {
    const state = court(law), before = JSON.stringify(state);
    const { successor, fromOutside } = ifRulerDied(state);
    assert.equal(JSON.stringify(state), before, law);
    assert.equal(successor.id, SERA, law);
    assert.equal(fromOutside, false, law);
    assert.equal(getSuccessionForecast(state).expectedRuler.id, successor.id, law);
  }
});

test('a usurper\'s successor is the usurper\'s own first candidate, not the lawful heir', () => {
  const state = court('primogeniture');
  state.offices.ruler.holderId = NAMAR;
  assert.equal(state.realm.lawfulRulerId, AREL);
  assert.equal(ifRulerDied(state).successor.id, KELAN);
});

test('with nobody left at court the elective law elects from outside and the other laws find nobody', () => {
  for (const law of SUCCESSION_LAWS) {
    const state = court(law);
    for (const person of Object.values(state.people)) if (person.id !== AREL) person.diedAt = state.date;
    const count = Object.keys(state.people).length;
    assert.deepEqual(ifRulerDied(state), { successor: null, fromOutside: law === 'elective' }, law);
    assert.equal(getSuccessionForecast(state).electionFromOutside, law === 'elective', law);
    assert.equal(Object.keys(state.people).length, count, `${law}: nobody is created`);
  }
});

test('after a death the successor follows the lawful claim the legal refresh passed on', () => {
  const state = court('primogeniture'), events = [];
  state.people[AREL].diedAt = state.date;
  reconcileLegalPosition(state, events);
  assert.equal(deathSuccession(state, state.people[AREL], { lawfulBeforeId: AREL }).successor.id, SERA);
});

test('the legal refresh passes a dead lawful ruler\'s claim once and logs it once', () => {
  const state = court('primogeniture'), events = [];
  state.people[AREL].diedAt = state.date;
  reconcileLegalPosition(state, events);
  assert.equal(state.realm.lawfulRulerId, SERA);
  assert.equal(state.realm.legalHeirId, MIRA);
  const logged = events.filter((event) => event.type === 'legal_succession');
  assert.deepEqual(logged.map((event) => [event.title, event.participants]), [['Det rättsliga tronanspråket förs vidare', [AREL, SERA]]]);
  assert.equal(state.memories.filter((memory) => memory.type === 'inherited_claim').length, 1);
  reconcileLegalPosition(state, events);
  assert.equal(events.filter((event) => event.type === 'legal_succession').length, 1, 'an unchanged claim logs nothing');
});

test('governance names the legal heir from the Succession module without being handed the candidates', () => {
  for (const law of SUCCESSION_LAWS) {
    const state = court(law);
    state.realm.legalHeirId = null;
    refreshLegalClaims(state);
    assert.equal(state.realm.legalHeirId, rulerCandidates(state, state.people[AREL])[0].id, law);
  }
});

test('the election forecast is the vote the succession forecast shows, and only under the elective law', () => {
  const state = court('elective'), ruler = rulerOf(state), shown = getSuccessionForecast(state).election, merit = court('merit');
  assert.deepEqual(electionForecast(state, ruler, [ruler.id], shown.precision), shown);
  assert.equal(electionForecast(merit, rulerOf(merit), [AREL], shown.precision), null);
});

test('the law reform cycles the four laws in order', () => {
  assert.deepEqual(SUCCESSION_LAWS.map(nextSuccessionLaw), ['merit', 'elective', 'partition', 'primogeniture']);
});

test('the hooks bag no longer carries the candidates', () => {
  assert.equal(Object.hasOwn(actionHooks(court('primogeniture')), 'rulerCandidates'), false);
});
