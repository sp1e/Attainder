import test from 'node:test';
import assert from 'node:assert/strict';
import { citiesFor, polityMappings } from '../../../scripts/build-historical-scenarios.mjs';
import { seatMarkerPolityRecords } from './authored-scenarios.mjs';

test('citiesFor marks marker settlements and leaves every other feature as it was', () => {
  const at = (id, placement, polityId) => ({ id, nameSv: id, noteSv: 'n', coordinates: [1, 2], polityId, regionId: 'r', placement, sourceIds: ['s'] });
  const h = { playablePolityIds: ['a', 'm'], courtSeeds: { a: { seatId: 'a-seat' }, m: { seatId: 'm-seat' } },
    settlements: [at('a-seat', 'inside', 'a'), at('m-seat', 'marker', 'm'), at('t-seat', 'marker', 't')] };
  const [inside, court, mapOnly] = citiesFor(h).features.map(f => f.properties);
  assert.equal(Object.hasOwn(inside, 'marker'), false);
  assert.equal(inside.seat, true);
  assert.deepEqual([court.marker, court.seat, mapOnly.marker, mapOnly.seat], [true, true, true, false]);
});

test('a seat-marker playable needs no reviewed map feature, and its record follows the mapped polities', () => {
  const pkg = { coreIndex: 0, mapMappings: review => review.mapMappings, coreSourceIds: ['x'] };
  const review = { mapMappings: [{ index: 0, polityId: 'a', nameSv: 'A', sourceIds: ['x'], noteSv: 'n' }, { index: 1, polityId: 'b', nameSv: 'B', sourceIds: ['x'], noteSv: 'n' }] };
  const record = { id: 'm', nameSv: 'M', sourceIds: ['x'], boundary: 'uncertain', kind: 'city-state', territory: { mode: 'seat-marker' }, noteSv: 'n' };
  const h = () => ({ contentId: 't', playablePolityIds: ['a', 'm'], polities: [{ id: 'a', nameSv: 'A' }] });
  const built = h();
  polityMappings(pkg, built, review, [record]);
  assert.deepEqual(built.polities.map(p => p.id), ['a', 'b', 'm']);
  assert.throws(() => polityMappings(pkg, h(), review), /t: no reviewed map feature for playable polity m/);
});

test('only the Charlemagne package has seat-marker polity records, in the ids table order', () => {
  assert.deepEqual(seatMarkerPolityRecords('charlemagne-800').map(r => r.id), ['copan', 'aguateca', 'uyghur-khaganate', 'tikal', 'calakmul', 'palenque']);
  for (const contentId of ['egypt-3000bc', 'john-1200', 'world-1500']) assert.deepEqual(seatMarkerPolityRecords(contentId), []);
});
