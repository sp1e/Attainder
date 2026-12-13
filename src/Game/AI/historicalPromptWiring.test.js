/*! Open Historia - historical prompt and lookup wiring regressions, AGPL-3.0-or-later (see LICENSE). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPromptRegionCatalog } from './promptRegionCatalog.js';
import { buildPlayerPolityRegionsText, buildWorldSummary, filterToRenderedRegions, playerPolityLabel } from './promptContext.js';
import { normalizeWorldState } from '../../runtime/gameState.js';
import { buildLookupContext, executeLookup } from './lookupTools.js';

const promptSource = readFileSync(new URL('./promptContext.js', import.meta.url), 'utf8');
const gameplaySource = readFileSync(new URL('./gameplay.js', import.meta.url), 'utf8');
const scenario = [
  { id: 'hbm-19', name: 'Nile', country: 'egypt' },
  { id: 'hbm-20', name: 'Delta', country: 'egypt' },
  { id: 'USA.1_1', name: 'Uncertain Shore', country: '' },
];
const stock = [
  { id: 'GHA.1_1', name: 'Ashanti', country: 'Ghana' },
  { id: 'CHN.1_1', name: 'Hong Kong', country: 'China' },
  { id: 'IND.1_1', name: 'Uttarakhand', country: 'India' },
  { id: 'PAK.1_1', name: 'Gilgit-Baltistan', country: 'Pakistan' },
];
const world = { historicalScenario: { kind: 'historical' }, customRegions: true,
  regionOwnershipOverrides: { 'hbm-19': 'egypt', 'hbm-20': 'new-realm' },
  polityOverrides: { egypt: { code: 'egypt', name: 'Egypt', aliases: [] }, 'new-realm': { code: 'new-realm', name: 'New Realm', aliases: [] } } };
const scenarioGeometry = { type: 'FeatureCollection', features: scenario.map((row, index) => ({
  type: 'Feature', properties: { id: row.id, name: row.name, owner: row.country },
  geometry: { type: 'Polygon', coordinates: [[[index, 0], [index + 0.8, 0], [index + 0.8, 0.8], [index, 0]]] },
})) };
const bundle = w => ({ world: w, game: { country: 'egypt' }, events: [], chats: [] });
const normalizeString = v => String(v ?? '').trim();
const normalizeArray = v => Array.isArray(v) ? v : [];
const loadScenario = async () => scenario;
const loadRegionCatalog = async () => [...scenario, ...stock];
const selectCatalog = w => buildPromptRegionCatalog(w, { loadScenario, loadCombined: loadRegionCatalog });

// Execute the production assembly functions with the real selector, summary and
// lookup engine; replace only their I/O boundaries with a scenario and stock catalog.
const loaderAt = promptSource.indexOf('const loadRegions = async');
const loaderEnd = promptSource.indexOf('\n', loaderAt);
const promptAt = promptSource.indexOf('export const buildPromptContext = async');
assert.ok(loaderAt >= 0 && promptAt > loaderAt);
const promptCode = `${promptSource.slice(loaderAt, loaderEnd)}\n${promptSource.slice(promptAt).replace('export const buildPromptContext', 'const buildPromptContext')}\nreturn buildPromptContext;`;
const assemblePrompt = new Function('buildPromptRegionCatalog', 'loadRegionCatalog', 'normalizeArray', 'normalizeString', 'buildWorldSummary', 'playerPolityLabel', promptCode)(selectCatalog, loadRegionCatalog, normalizeArray, normalizeString, buildWorldSummary, playerPolityLabel);

const lookupAt = gameplaySource.indexOf('const buildTaskLookups =');
const lookupEnd = gameplaySource.indexOf('// The places a text names', lookupAt);
assert.ok(lookupAt >= 0 && lookupEnd > lookupAt);
const lookupCode = `${gameplaySource.slice(lookupAt, lookupEnd)}\nreturn buildTaskLookups;`;
const deps = { lookupFunctionsEnabled: () => true, SIMULATION_AUDIENCE: 'simulation', LOOKUP_TOOLS: [],
  normalizeWorldState, normalizeArray, normalizeString, buildPromptRegionCatalog: selectCatalog, loadRegionCatalog,
  readJson: async url => url === 'regions' ? scenarioGeometry : { features: [] }, JSON_URLS: { regionsGeojson: 'regions', citiesGeojson: 'cities' },
  filterToRenderedRegions, buildLookupContext, executeLookup };
const assembleLookups = new Function(...Object.keys(deps), lookupCode)(...Object.values(deps));

test('actual historical prompt and lookup assembly excludes stock rows and keeps scenario regions and runtime owner', async () => {
  const b = bundle(world);
  const result = await assemblePrompt(b, { requiredKeys: ['worldSummary'] });
  assert.match(result.worldSummary, /Nile/);
  assert.match(result.worldSummary, /New Realm/);
  assert.doesNotMatch(result.worldSummary, /Ashanti|Hong Kong|Uttarakhand|Gilgit-Baltistan|Ghana|China|India|Pakistan/);
  const lookup = assembleLookups(b);
  for (const name of ['Ashanti', 'Hong Kong', 'Uttarakhand', 'Gilgit-Baltistan']) {
    assert.equal((await lookup.execute('find_region', { name })).matches.length, 0, name);
  }
  assert.equal((await lookup.execute('find_region', { name: 'Uncertain Shore' })).bestMatch.name, 'Uncertain Shore');
  const delta = await lookup.execute('find_region', { name: 'Delta' });
  assert.match(JSON.stringify(delta), /new-realm/i);
});

test('same actual assembly retains stock rows for a legacy map', async () => {
  const b = bundle({ customRegions: false });
  const result = await assemblePrompt(b, { requiredKeys: ['worldSummary'] });
  assert.match(result.worldSummary, /Ghana/);
  const ashanti = await assembleLookups(b).execute('find_region', { name: 'Ashanti' });
  assert.equal(ashanti.bestMatch.name, 'Ashanti');
});

// A seat-marker realm owns no mapped region; the model reads its seat, not an exile or a province list.
const copanWorld = (lost = false) => normalizeWorldState({
  regionOwnershipOverrides: {},
  polityOverrides: { copan: { code: 'copan', name: 'Copán', aliases: [] } },
  historicalScenario: { kind: 'historical',
    polities: [{ id: 'copan', nameSv: 'Copán', kind: 'city-state', boundary: 'uncertain', territory: { mode: 'seat-marker' } }],
    settlements: [{ id: 'copan-site', nameSv: 'Copán', polityId: 'copan', regionId: 'physical-1199', placement: 'marker', coordinates: [-89.1667, 14.8667] }] },
  ...(lost ? { lostSeatIds: ['copan-site'] } : {}),
});

test('a seat-marker player reads its seat and no exile text', async () => {
  const text = await buildPlayerPolityRegionsText({ world: copanWorld(), game: { country: 'copan' }, events: [], chats: [] });
  assert.match(text, /SEAT-MARKER realm/);
  assert.match(text, /seat at Copán \(seat id "copan-site"\)/);
  assert.doesNotMatch(text, /LANDLESS/);
});

test('a seat-marker player who lost the seat reads that', async () => {
  const text = await buildPlayerPolityRegionsText({ world: copanWorld(true), game: { country: 'copan' }, events: [], chats: [] });
  assert.match(text, /has lost its seat at Copán \(seat id "copan-site"\)/);
  assert.doesNotMatch(text, /LANDLESS/);
});

// The dossier in gameplay.js and the stats worker's kernel write the same seat line, with the seat id.
test('both dossiers take the seat-marker territory line from one helper', () => {
  for (const file of ['./gameplay.js', './countryStatsWorkerKernel.js']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.match(source, /seatMarkerTerritoryLine\(world, code\)/, file);
    assert.doesNotMatch(source, /rules from its seat at \$\{seatName\}/, file);
  }
});

// A foreign seat-marker realm holds no region, so list_powers names it with its seat: a Copán campaign can
// then take Aguateca's seat by its id. One that has gained a region keeps its seat beside the count.
test('list_powers lists seat-marker realms with their seat id, held or lost', () => {
  const world = normalizeWorldState({
    regionOwnershipOverrides: { r1: 'aguateca', r2: 'frankia' },
    polityOverrides: { frankia: { code: 'frankia', name: 'Frankia', aliases: [] }, copan: { code: 'copan', name: 'Copán', aliases: [] },
      aguateca: { code: 'aguateca', name: 'Aguateca', aliases: [] }, tikal: { code: 'tikal', name: 'Tikal', aliases: [] } },
    historicalScenario: { kind: 'historical',
      polities: [{ id: 'frankia', nameSv: 'Frankia' }, ...['copan', 'aguateca', 'tikal'].map(id => ({ id, nameSv: id, kind: 'city-state', boundary: 'uncertain', territory: { mode: 'seat-marker' } }))],
      settlements: [{ id: 'aachen', nameSv: 'Aachen', polityId: 'frankia', placement: 'inside' },
        { id: 'copan-site', nameSv: 'Copán', polityId: 'copan', placement: 'marker' },
        { id: 'aguateca-site', nameSv: 'Aguateca', polityId: 'aguateca', placement: 'marker' },
        { id: 'tikal-site', nameSv: 'Tikal', polityId: 'tikal', placement: 'marker' }] },
    lostSeatIds: ['tikal-site'],
  });
  const square = (x) => ({ type: 'Polygon', coordinates: [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]] });
  const context = buildLookupContext({ regions: [{ id: 'r1', name: 'One', geometry: square(0) }, { id: 'r2', name: 'Two', geometry: square(2) }], world, player: 'copan' });
  const powers = Object.fromEntries(executeLookup(context, 'list_powers', {}).powers.map(power => [power.name, power]));
  assert.deepEqual(powers.copan, { name: 'copan', regions: 0, seat: { id: 'copan-site', name: 'Copán' }, player: true });
  assert.deepEqual(powers.aguateca, { name: 'aguateca', regions: 1, seat: { id: 'aguateca-site', name: 'Aguateca' } });
  assert.deepEqual(powers.tikal, { name: 'tikal', regions: 0, seat: { id: 'tikal-site', name: 'Tikal', lost: true } });
  assert.deepEqual(powers.frankia, { name: 'frankia', regions: 1 });
  assert.equal(executeLookup(context, 'power_info', { name: 'Copán' }).seat.id, 'copan-site');
});
