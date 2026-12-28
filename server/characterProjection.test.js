import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projectPreparedCharacterWorld } from './characterProjection.js';
import { createHistoricalCharacterSystem } from './characters/scenarioSeed.js';

// Copán's seat is a marker in physical-1199, a region that covers the whole of the Americas. A city drawn as a
// marker is matched by its own id, never by its region, so a marker placed elsewhere in the region keeps its note.
test('a map marker in the Americas is not tied to Copán\'s seat', () => {
  const data = JSON.parse(readFileSync(new URL('./seed/historical/charlemagne-800/scenario.json', import.meta.url), 'utf8')).data;
  const state = createHistoricalCharacterSystem({ historicalScenario: data.world.historicalScenario, date: data.game.startDate, polityId: 'copan', seed: 321 });
  assert.equal(state.cities['copan-site'].regionId, 'physical-1199');
  const world = { markers: [{ id: 'm1', regionId: 'physical-1199', note: 'x' }, { id: 'copan-site', regionId: 'physical-1199', note: 'Sätet' }] };
  const [elsewhere, seat] = projectPreparedCharacterWorld(world, state).markers;
  assert.equal(elsewhere.note, 'x');
  assert.match(seat.note, /^Sätet\n\[Familjepolitik\] /);
});
