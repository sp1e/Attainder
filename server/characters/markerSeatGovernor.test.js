// The ruler of a seat-marker realm does not govern the realm's own seat: it is the one place the realm holds, and the
// ruler already sits there. Spec: world-cultures phase 7.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addGameMonths } from '../gameDates.js';
import { advanceCharacters, executeCharacterCommand, getCharacterPresentation, normalizeCharacterSystem } from './index.js';
import { createHistoricalCharacterSystem } from './scenarioSeed.js';

const { game, world } = JSON.parse(readFileSync(new URL('../seed/historical/charlemagne-800/scenario.json', import.meta.url), 'utf8')).data;
const start = (polityId, mode, seed = 17) => createHistoricalCharacterSystem({ historicalScenario: world.historicalScenario, date: game.startDate, polityId, mode, seed });
const order = (state, type, payload) => executeCharacterCommand(state, { id: `order-${state.revision}`, expectedRevision: state.revision, type, payload });
const seatOffice = (state) => state.offices[Object.values(state.cities)[0].governorOfficeId];

for (const polityId of ['copan', 'aguateca', 'uyghur-khaganate']) {
  test(`${polityId}: the realm's own appointments never leave the ruler governing the seat, also after an accession`, () => {
    for (const seed of [1, 17, 777]) {
      let state = start(polityId, 'family', seed);
      let filled = 0;
      for (let year = 1; year <= 8 && !state.status.ended; year++) {
        const result = advanceCharacters(state, addGameMonths(state.date, 12), { id: `year-${year}` });
        assert.equal(result.ok, true, result.error);
        state = result.state;
        const { holderId } = seatOffice(state);
        if (holderId) { filled++; assert.notEqual(holderId, state.offices.ruler.holderId, `seed ${seed}, year ${year}`); }
      }
      assert.ok(filled > 0, `seed ${seed}: somebody else governs the seat`);
    }
  });
}

test('a player who rules cannot take the seat as governor, and may appoint another', () => {
  const state = start('uyghur-khaganate', 'realm');
  const officeId = seatOffice(state).id;
  const refused = order(state, 'appoint', { officeId, personId: 'huaixin' });
  assert.equal(refused.ok, false);
  assert.equal(refused.error, 'Välj en annan person.');
  const given = order(state, 'appoint', { officeId, personId: 'generated-courtier-1' });
  assert.equal(given.ok, true, given.error);
  assert.equal(given.state.offices[officeId].holderId, 'generated-courtier-1');
});

test('a governor who takes the throne leaves the seat, and the history keeps the reason', () => {
  let state = start('uyghur-khaganate', 'realm');
  const officeId = seatOffice(state).id;
  const heir = getCharacterPresentation(state).succession?.heirId ?? 'generated-courtier-2';
  const appointed = order(state, 'appoint', { officeId, personId: heir });
  assert.equal(appointed.ok, true, appointed.error);
  const abdicated = order(appointed.state, 'abdicate', {});
  assert.equal(abdicated.ok, true, abdicated.error);
  state = normalizeCharacterSystem(abdicated.state);
  assert.equal(state.offices.ruler.holderId, heir);
  assert.equal(state.offices[officeId].holderId, null);
  assert.equal(state.offices[officeId].history.at(-1).personId, null);
});
