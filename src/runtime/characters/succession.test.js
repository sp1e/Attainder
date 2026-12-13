// The Succession module (server/characters/succession.js): the candidate order under all four laws, the successor at a
// ruler's death, the election from outside the court, the legal claim and the law reform cycle. The tests ask the module
// directly and run no death: a person who must be gone gets a death date and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { actionHooks, createCharacterSystem, getCharacterAge, getCharacterPresentation, getSuccessionForecast, normalizeCharacterSystem } from './index.js';
import { SUCCESSION_LAWS } from './content.js';
import { refreshLegalClaims } from './governance.js';
import { rulerOf } from './representation.js';
import { createHistoricalCharacterSystem } from './scenarioSeed.js';
import { familySupport } from './support.js';
import { deathSuccession, electionForecast, nextSuccessionLaw, reconcileLegalPosition, rulerCandidates } from './succession.js';

const plain = (value) => JSON.parse(JSON.stringify(value));

// The demo court: Arel rules with his wife Iset; their daughter Sera (28) is the heir, with her husband Tarek and their
// children Mira (10) and Neri (6). Namar heads the second house; his son Kelan is 28.
const AREL = 'person-0-0', ISET = 'person-0-1', SERA = 'person-0-2', MIRA = 'person-0-4', NAMAR = 'person-1-0', KELAN = 'person-1-2';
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

test('under merit the claim penalty can drop the new claim holder behind another candidate, and the death still crowns the holder', () => {
  const state = court('merit'), arel = state.people[AREL];
  for (const person of Object.values(state.people)) Object.assign(person.skills, { diplomacy: 0, stewardship: 0 });
  arel.diedAt = state.date;
  // Kelan leads Arel's house by less than 1.2 merit, the claim penalty: −12 family support for the house of an uncrowned claim holder.
  const merit = (id) => familySupport(state, state.families[state.people[id].familyId]) / 10;
  state.people[KELAN].skills.diplomacy = Math.floor(merit(SERA) - merit(KELAN)) + 1;
  assert.equal(rulerCandidates(state, arel)[0].id, KELAN);
  reconcileLegalPosition(state, []);
  assert.equal(state.realm.lawfulRulerId, KELAN);
  assert.equal(rulerCandidates(state, arel)[0].id, ISET, 'the penalty puts Arel\'s house ahead');
  assert.equal(deathSuccession(state, arel, { lawfulBeforeId: AREL }).successor.id, KELAN);
});

test('in a dissolved realm a dead lawful ruler keeps the claim and nobody follows', () => {
  for (const law of SUCCESSION_LAWS) {
    const state = court(law), arel = state.people[AREL];
    arel.diedAt = state.date;
    state.realm.alive = false;
    reconcileLegalPosition(state, []);
    assert.equal(state.realm.lawfulRulerId, AREL, law);
    assert.equal(rulerCandidates(state, arel)[0].id, SERA, `${law}: the line still has an heir`);
    assert.equal(deathSuccession(state, arel, { lawfulBeforeId: AREL }).successor, null, law);
  }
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

// Karl's court on Christmas Day 800 (seed 777): nine living children, six of them adults; the royal house holds 110 silver,
// 2 estates and 45 influence. The death runs through the engine (the kill transition into killPeople), not a hand-built order.
test('a ruler\'s death under the partition law crowns the eldest child and the next three adult children found houses', () => {
  const DATA = JSON.parse(readFileSync(new URL('../../../server/seed/historical/charlemagne-800/scenario.json', import.meta.url), 'utf8')).data;
  const state = createHistoricalCharacterSystem({ historicalScenario: plain(DATA.world.historicalScenario), date: DATA.game.startDate, polityId: 'carolingian-realm', mode: 'realm', seed: 777 });
  state.realm.successionLaw = 'partition';
  const HOUSE = 'royal-house', HEIR = 'karl-den-yngre', founders = ['pippin-av-italien', 'ludvig-av-akvitanien', 'rotrud'];
  const before = Object.keys(state.families).length, events = [];
  actionHooks(state).kill(['karl'], events, 'Ett prov');
  assert.equal(rulerOf(state).id, HEIR);
  assert.equal(Object.keys(state.families).length, before + 3);
  for (const id of founders) {
    const house = state.families[state.people[id].familyId];
    assert.notEqual(house.id, HOUSE, id);
    assert.equal(house.headId, id);
    assert.deepEqual({ treasury: house.treasury, estates: house.estates, influence: house.influence }, { treasury: 27, estates: 0, influence: 11 }, id);
  }
  assert.equal(state.families[state.people['pippin-av-italien'].familyId].name, 'Pippin av Italiens gren av Karls hus');
  for (const id of [HEIR, 'berta', 'gisela', 'teoderada']) assert.equal(state.people[id].familyId, HOUSE, id);
  const royal = state.families[HOUSE];
  assert.deepEqual({ treasury: royal.treasury, estates: royal.estates, influence: royal.influence, headId: royal.headId }, { treasury: 29, estates: 2, influence: 12, headId: HEIR });
  const [event, ...rest] = events.filter((e) => e.type === 'partition');
  assert.equal(rest.length, 0);
  assert.equal(event.title, 'Arvet efter Karl (Karl den store) delas');
  assert.equal(event.description, 'Karl den yngre ärver tronen. Pippin av Italien, Ludvig av Akvitanien och Rotrud delar arvet efter Karl (Karl den store) och grundar egna hus: Pippin av Italiens gren av Karls hus, Ludvig av Akvitaniens gren av Karls hus, Rotruds gren av Karls hus.');
  normalizeCharacterSystem(plain(state));
});
