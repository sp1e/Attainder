import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COURT_FAILURES, ENGINE_OFFICE_IDS, engineCourtFailures, playablePolityKind, safeId, validPolityKind } from '../../../server/characters/courtSeedRules.js';
import { validateHistoricalCourt } from '../historicalScenarios.js';
import { SUCCESSION_LAWS } from '../../../server/characters/content.js';
import { createHistoricalCharacterSystem } from '../../../server/characters/scenarioSeed.js';
import { SHIPPED_START_FOLDERS } from '../testing/shippedHistoricalStarts.js';

const clone = value => JSON.parse(JSON.stringify(value));
const load = id => JSON.parse(readFileSync(new URL(`../../../server/seed/historical/${id}/scenario.json`, import.meta.url), 'utf8')).data;
const base = () => {
  const data = load('john-1200');
  return { data, court: data.world.historicalScenario.courtSeeds[data.game.country] };
};
const MESSAGE = 'Det historiska hovets uppgifter kan inte användas av karaktärssystemet.';

test('every shipped court passes the engine check', () => {
  for (const id of SHIPPED_START_FOLDERS) {
    const data = load(id);
    for (const [polityId, court] of Object.entries(data.world.historicalScenario.courtSeeds)) {
      assert.deepEqual(engineCourtFailures(court), [], `${id} ${polityId}`);
    }
  }
});

const CASES = [
  ['an id with a space', COURT_FAILURES.id, c => { c.families[0].id = 'bad id'; }],
  ['a reserved prototype id', COURT_FAILURES.id, c => { c.religions[0].id = '__proto__'; }],
  ['an unsafe city id (the governor office id)', COURT_FAILURES.id, c => { c.cities.push({ id: 'x'.repeat(155), regionId: 'r', familyId: c.families[0].id }); }],
  ['a person id in the person-<n> namespace', COURT_FAILURES.reservedPersonId, c => { c.people[1].id = 'person-4'; }],
  ['a person without a name', COURT_FAILURES.person, c => { c.people[0].name = '  '; }],
  ['a person with an unknown sex', COURT_FAILURES.person, c => { c.people[0].sex = 'other'; }],
  ['mechanics with a negative skill', COURT_FAILURES.person, c => { c.people[0].mechanics = { archetype: 'steward', traits: ['dutiful'], skills: { ...c.people[0].mechanics?.skills, command: -1 } }; }],
  ['mechanics with an unknown archetype', COURT_FAILURES.person, c => { c.people[0].mechanics = { archetype: 'constructor', traits: ['dutiful'], skills: {} }; }],
  ['a parent cycle', COURT_FAILURES.parentCycle, c => { const [a, b] = c.people; a.legalParentIds = [b.id]; b.legalParentIds = [a.id]; }],
  ['a person who is their own parent', COURT_FAILURES.parentCycle, c => { c.people[0].legalParentIds = [c.people[0].id]; }],
  ['an office outside the engine roles', COURT_FAILURES.office, c => { c.offices.push({ id: 'treasurer', holderId: c.rulerId }); }],
  ['a succession law the engine lacks', COURT_FAILURES.law, c => { c.successionLaw = 'tanistry'; }],
  ['a null succession law', COURT_FAILURES.law, c => { c.successionLaw = null; }],
];
for (const [name, code, mutate] of CASES) test(`the engine check reports ${name} as ${code}`, () => {
  const { data, court } = base();
  assert.deepEqual(engineCourtFailures(court), []);
  mutate(court);
  assert.ok(engineCourtFailures(court).includes(code), JSON.stringify(engineCourtFailures(court)));
  // The factory refuses because its validator refuses (the same shared check); the seed's own
  // call in scenarioSeed.js (validateEngineSeed) stays as defence in depth.
  const h = data.world.historicalScenario;
  const checked = validateHistoricalCourt(h, { date: data.game.startDate, polityId: data.game.country });
  assert.equal(checked.ok, false);
  assert.equal(checked.code, 'invalidCourt');
  assert.throws(() => createHistoricalCharacterSystem({ historicalScenario: h, date: data.game.startDate, polityId: data.game.country, seed: 1 }), { message: MESSAGE });
});

test('every supported succession law and every engine office passes', () => {
  const { court } = base();
  for (const successionLaw of [undefined, ...SUCCESSION_LAWS]) assert.deepEqual(engineCourtFailures({ ...court, successionLaw }), [], String(successionLaw));
  for (const id of ENGINE_OFFICE_IDS) assert.deepEqual(engineCourtFailures({ ...court, offices: [{ id }] }), []);
});

test('the check returns a list and does not throw on missing or malformed input', () => {
  for (const court of [undefined, null, {}, { people: 'x', offices: 3 }, { people: [null, 4], cities: [null] }]) {
    assert.ok(Array.isArray(engineCourtFailures(court)));
  }
  assert.deepEqual(engineCourtFailures({ people: [], families: [], religions: [], offices: [], cities: [] }), []);
});

test('an unknown parent id is not a cycle', () => {
  const { court } = base();
  court.people[0].legalParentIds = ['nobody'];
  assert.deepEqual(engineCourtFailures(court), []);
});

test('the check does not mutate the court', () => {
  const { court } = base();
  const before = clone(court);
  engineCourtFailures(court);
  assert.deepEqual(court, before);
});

test('id and polity helpers keep their meaning', () => {
  assert.equal(safeId('ok-id:1.2_x'), true);
  assert.equal(safeId('constructor'), false);
  assert.equal(safeId('has space'), false);
  assert.equal(validPolityKind({}), true);
  assert.equal(validPolityKind({ kind: 'nonsense' }), false);
  assert.equal(playablePolityKind({ kind: 'non-state' }), false);
  assert.equal(playablePolityKind({ kind: 'chiefdom' }), true);
});
