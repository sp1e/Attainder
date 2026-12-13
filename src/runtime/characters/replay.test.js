import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addGameMonths } from '../gameDates.js';
import { advanceCharacters, executeCharacterCommand, getCharacterPresentation } from './index.js';
import { createHistoricalCharacterSystem } from './scenarioSeed.js';

// The replay guard for the engine refactors (plan docs/superpowers/plans/2026-12-12-deepen-modules.md, Review Focus 2).
// A seeded campaign advanced 50 years must end in the same state before and after a change that only moves code.
// The goldens were recorded at faab771d, before Task A2. Later tasks may not edit this file or its goldens: a different
// hash means a random draw moved or a rule changed, and the fix belongs in the code.
// The setup is courtBalance.test.js's century run: the Charlemagne scenario, no player commands, yearly advances.

const CHARLEMAGNE = JSON.parse(readFileSync(new URL('../../../server/seed/historical/charlemagne-800/scenario.json', import.meta.url), 'utf8')).data;
const YEARS = 50;
const ok = (result) => { assert.equal(result.ok, true, result.error); return result.state; };

// The final state and every event the advances returned, since the saved log keeps only its last 120 public entries.
function campaign(polityId, mode, seed) {
  let state = createHistoricalCharacterSystem({ historicalScenario: CHARLEMAGNE.world.historicalScenario, date: CHARLEMAGNE.game.startDate, polityId, mode, seed });
  const events = [];
  for (let year = 1; year <= YEARS && !state.status.ended; year++) {
    const result = advanceCharacters(state, addGameMonths(state.date, 12), { id: `${polityId}:${mode}:${seed}:${year}` });
    state = ok(result);
    events.push(...result.events);
  }
  return { state, events };
}

// JSON with every object's keys in sorted order, so the hash reads the values and not the insertion order.
function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().filter((key) => value[key] !== undefined).map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

const digest = (run) => createHash('sha256').update(stableStringify(run)).digest('hex');

// Three runs that between them reach successions, forced abdications, prisoners, ransoms, factions, plots, duels and
// the family campaign's own representative. The family run ends in 827 when the house dies out, which the loop allows.
const RUNS = Object.freeze([
  { polityId: 'carolingian-realm', mode: 'realm', seed: 104729, golden: 'd19bbebf394b6e1b51f55dd58ca866903ecd193d5e912a86e7d54a5ab5175cbd' },
  { polityId: 'papal-states', mode: 'realm', seed: 321, golden: '4d0e46ecd9bcc540fb59a314c85cc0182ba1eb941d8f851f42c8fae9771f2e3a' },
  { polityId: 'carolingian-realm', mode: 'family', seed: 104729, golden: '3583c022a25ee7c851cf515bed699f8df152e5f9731043f58d6d2f9f2c3a74db' },
]);

for (const { polityId, mode, seed, golden } of RUNS) {
  test(`${polityId} in ${mode} mode on seed ${seed} matches its recorded replay over ${YEARS} yearly advances`, () => {
    const hash = digest(campaign(polityId, mode, seed));
    assert.equal(digest(campaign(polityId, mode, seed)), hash, 'two runs of the same campaign differ');
    assert.equal(hash, golden);
  });
}

// The command paths (Task A2 fix round 1, golden recorded at faab771d): one Charlemagne realm campaign with the player's
// own orders. Each year the player holds a feast, sends an envoy to Córdoba and asks a courtier for support. In the first
// year Karl marries the bride alliances.test.js adds to Córdoba's record, and in the third he abdicates. Every open story
// takes its first open choice before the year advances. The digest covers the final state, each command's result and
// events, the events of each year, and a hash of the presentation after every step, where the handover shows.
const CORDOBA = 'emirate-of-cordoba', BRIDE = 'test-bride';
const COMMAND_YEARS = 8;
const PARTNERS = Object.freeze(['karl-den-yngre', 'pippin-av-italien', 'ludvig-av-akvitanien', 'rotrud', 'berta', 'gisela', 'generated-courtier-1', 'generated-courtier-2']);
const COMMAND_GOLDEN = '60ac1441c66108d588bff183d12e5c1f965f28eb349cdc17c8e2c4a6d34541e5';
const COMMAND_TYPES = Object.freeze(['abdicate', 'converse_request', 'envoy_request', 'foreign_marriage', 'hold_feast', 'resolve_story']);

function commandCampaign() {
  let state = createHistoricalCharacterSystem({ historicalScenario: CHARLEMAGNE.world.historicalScenario, date: CHARLEMAGNE.game.startDate, polityId: 'carolingian-realm', mode: 'realm', seed: 777 });
  state.foreignRealms.find((realm) => realm.id === CORDOBA).people[BRIDE] = { id: BRIDE, name: 'Prova bint al-Hakam', sex: 'female', bornAt: '0782-03-01', diedAt: null, parentIds: ['al-hakam-i'], spouseIds: [], origin: 'documented' };
  const trail = [], accepted = new Set();
  let order = 0;
  const look = () => trail.push(digest(getCharacterPresentation(state)));
  const run = (type, payload = {}, origin) => {
    const result = executeCharacterCommand(state, { id: `script-${++order}`, expectedRevision: state.revision, type, payload, ...(origin ? { origin } : {}) });
    trail.push({ type, ok: result.ok, error: result.error ?? null, events: result.events });
    if (result.ok) { state = result.state; accepted.add(type); }
    look();
  };
  const answerStories = () => {
    for (const story of getCharacterPresentation(state).stories.filter((item) => item.status === 'open')) {
      const choice = story.choices.find((item) => !item.disabledReason);
      if (choice) run('resolve_story', { storyId: story.id, choiceId: choice.id });
    }
  };
  for (let year = 1; year <= COMMAND_YEARS && !state.status.ended; year++) {
    run('hold_feast');
    if (year === 1) run('foreign_marriage', { personId: 'karl', partnerKey: `${CORDOBA}|${BRIDE}` });
    run('envoy_request', { realmId: CORDOBA, kind: 'reconcile', offerSilver: 0, arguments: [], argumentScore: 0 }, 'converse');
    run('converse_request', { personId: PARTNERS[year - 1], kind: 'support', offerSilver: 0, hookId: null, arguments: [], argumentScore: 0 }, 'converse');
    if (year === 3) run('abdicate');
    answerStories();
    const result = advanceCharacters(state, addGameMonths(state.date, 12), { id: `script-year-${year}` });
    state = ok(result);
    trail.push({ year, events: result.events });
    look();
  }
  return { state, trail, accepted };
}

test(`a Charlemagne realm campaign of feasts, an alliance, envoys, conversations and an abdication matches its recorded replay over ${COMMAND_YEARS} years`, () => {
  const first = commandCampaign(), second = commandCampaign();
  const hash = digest({ state: first.state, trail: first.trail });
  assert.equal(digest({ state: second.state, trail: second.trail }), hash, 'two runs of the same campaign differ');
  assert.deepEqual([...first.accepted].sort(), COMMAND_TYPES, 'every scripted command type is accepted at least once');
  assert.equal(hash, COMMAND_GOLDEN);
});
