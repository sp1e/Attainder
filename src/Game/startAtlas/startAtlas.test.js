// Run: node --test src/Game/startAtlas/startAtlas.test.js
// The Atlas start screen's map data: a pin for every playable realm, and a world drawn from dots.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { historicalStartOptionFromSummary } from '../../runtime/historicalStartOptions.js';
import { historicalStartSummary } from '../../../server/historicalStartSummary.js';
import { SEAT_PINS, seatCoordinates, seatName, seatPinFor } from './seatPins.js';
import { LAT_BOTTOM, LAT_TOP, WORLD_HEIGHT, WORLD_WIDTH, dotPath, dotsAround, fitCamera, projectX, projectY, worldDots } from './worldDots.js';

const SHIPPED = { 'charlemagne-800': 'charlemagne-800', default: 'john-1200', 'egypt-3000bc': 'egypt-3000bc', 'world-1500': 'world-1500' };
const shippedOptions = () => Object.entries(SHIPPED).map(([scenarioId, folder]) => {
  const pkg = JSON.parse(readFileSync(new URL(`../../../server/seed/historical/${folder}/scenario.json`, import.meta.url), 'utf8'));
  return historicalStartOptionFromSummary(scenarioId, historicalStartSummary({ meta: pkg.scenario, data: pkg.data }));
});

test('every playable realm of the shipped starts has a pin', () => {
  const ids = shippedOptions().flatMap(option => option.polities.map(polity => polity.id));
  assert.equal(ids.length, 20);
  assert.deepEqual(ids.filter(id => !seatPinFor(id)), []);
});

test('the pins are places on the map, and the three Phase 7 seats are among them', () => {
  for (const [id, pin] of Object.entries(SEAT_PINS)) {
    assert.ok(typeof pin.ort === 'string' && pin.ort.length > 1, id);
    assert.ok(pin.lat <= LAT_TOP && pin.lat >= LAT_BOTTOM, `${id} lies inside the drawn latitudes`);
    assert.ok(pin.lon >= -180 && pin.lon <= 180, id);
  }
  assert.deepEqual(['copan', 'aguateca', 'uyghur-khaganate'].map(id => SEAT_PINS[id].ort), ['Copán', 'Aguateca', 'Ordu-Baliq']);
  assert.deepEqual([SEAT_PINS.copan.lat, SEAT_PINS.copan.lon], [14.84, -89.14]);
  assert.equal(Object.keys(SEAT_PINS).length, 20);
});

test('a realm without a pin gets none, without an error', () => {
  assert.equal(seatPinFor('no-such-realm'), null);
  assert.equal(seatPinFor(undefined), null);
  assert.equal(seatPinFor('toString'), null, 'an inherited name is no pin');
});

test('a seat reads in the UI language', () => {
  assert.equal(seatName(SEAT_PINS['byzantine-empire'], 'sv'), 'Konstantinopel');
  assert.equal(seatName(SEAT_PINS['byzantine-empire'], 'en'), 'Constantinople');
  assert.equal(seatName(SEAT_PINS['carolingian-realm'], 'en'), 'Aachen');
  assert.equal(seatCoordinates(SEAT_PINS['carolingian-realm'], 'sv'), '50,78° N 6,08° Ö');
  assert.equal(seatCoordinates(SEAT_PINS['inca-empire'], 'en'), '13.53° S 71.97° W');
});

test('the world is drawn as land dots, and a seat lights the dots around it', () => {
  const dots = worldDots();
  assert.ok(dots.length > 5000 && dots.length < 9000, `${dots.length} dots`);
  assert.equal(worldDots(), dots, 'computed once');
  assert.ok(dots.every(([lon, lat]) => projectX(lon) >= 0 && projectX(lon) <= WORLD_WIDTH && projectY(lat) >= 0 && projectY(lat) <= WORLD_HEIGHT));
  assert.match(dotPath(dots.slice(0, 2)), /^M[\d.]+ [\d.]+h\.01M[\d.]+ [\d.]+h\.01$/);
  // Every seat stands on or beside land, so its glow has dots to light.
  for (const [id, pin] of Object.entries(SEAT_PINS)) assert.ok(dotsAround(pin, dots).near.length > 0, id);
});

test('the camera keeps the pins inside the box it fits them to', () => {
  const box = { l: 30, t: 34, w: 600, h: 500 };
  const pins = ['carolingian-realm', 'tang-empire', 'silla'].map(seatPinFor);
  const camera = fitCamera(pins, box);
  for (const pin of pins) {
    const x = projectX(pin.lon) * camera.k + camera.tx, y = projectY(pin.lat) * camera.k + camera.ty;
    assert.ok(x >= box.l && x <= box.l + box.w && y >= box.t && y <= box.t + box.h, `${pin.ort} at ${x},${y}`);
  }
  const one = fitCamera([seatPinFor('papal-states')], box);
  assert.ok(one.k <= 0.7, 'one pin is not shown closer than 7 pixels per degree');
});
