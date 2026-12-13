import test from 'node:test';
import assert from 'node:assert/strict';
import { hasGettySeatSource, holdsSeat, isSeatMarkerPolity, seatMarkerSeat, validTerritory } from './historicalTerritory.js';

test('a polity is a seat-marker realm only with territory mode seat-marker', () => {
  assert.equal(isSeatMarkerPolity({ territory: { mode: 'seat-marker' } }), true);
  for (const p of [{}, { territory: null }, { territory: { mode: 'disc' } }, null]) assert.equal(isSeatMarkerPolity(p), false);
});
test('a territory is absent or exactly the seat-marker mode', () => {
  assert.equal(validTerritory({}), true);
  assert.equal(validTerritory({ territory: { mode: 'seat-marker' } }), true);
  for (const territory of [null, 'seat-marker', { mode: 'disc' }, { mode: 'seat-marker', radius: 5 }]) assert.equal(validTerritory({ territory }), false, JSON.stringify(territory));
});
test('a Getty seat source is an https Getty TGN record', () => {
  const sources = { g: { url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&subjectid=7018167' }, h: { url: 'http://www.getty.edu/vow/TGNFullDisplay?subjectid=1' }, x: { url: 'https://example.org/TGNFullDisplay?' } };
  assert.equal(hasGettySeatSource({ sourceIds: ['x', 'g'] }, sources), true);
  assert.equal(hasGettySeatSource({ sourceIds: ['h', 'x'] }, sources), false);
  assert.equal(hasGettySeatSource({ sourceIds: ['missing'] }, sources), false);
});

const world = (lostSeatIds) => ({
  historicalScenario: { kind: 'historical',
    polities: [{ id: 'frankia', nameSv: 'F' }, { id: 'copan', nameSv: 'Copán', territory: { mode: 'seat-marker' } }],
    settlements: [{ id: 'aachen', polityId: 'frankia', placement: 'inside' }, { id: 'copan-site', polityId: 'copan', placement: 'marker' }] },
  ...(lostSeatIds ? { lostSeatIds } : {}),
});
test('a seat-marker realm has its marker settlement as its seat; a mapped realm has none', () => {
  assert.equal(seatMarkerSeat(world(), 'copan')?.id, 'copan-site');
  assert.equal(seatMarkerSeat(world(), 'frankia'), null);
  assert.equal(seatMarkerSeat(world(), 'nowhere'), null);
  assert.equal(seatMarkerSeat({}, 'copan'), null);
});
test('a seat-marker realm holds its seat until the seat is lost', () => {
  assert.equal(holdsSeat(world(), 'copan'), true);
  assert.equal(holdsSeat(world(['copan-site']), 'copan'), false);
  assert.equal(holdsSeat(world(), 'frankia'), false);
});
