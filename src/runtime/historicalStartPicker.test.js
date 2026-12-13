import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupHistoricalStartRows, groupStartRowsByStart, historicalStartRows } from './historicalStartPicker.js';
import { historicalStartOptionFromSummary, orderHistoricalStarts } from './historicalStartOptions.js';
import { historicalStartSummary } from '../../server/historicalStartSummary.js';

// The three shipped starts as the card receives them; John installs as `default`.
const PACKAGES = { 'charlemagne-800': 'charlemagne-800', default: 'john-1200', 'egypt-3000bc': 'egypt-3000bc' };
const shippedOptions = () => orderHistoricalStarts(Object.entries(PACKAGES).map(([scenarioId, folder]) => {
  const pkg = JSON.parse(readFileSync(new URL(`../../server/seed/historical/${folder}/scenario.json`, import.meta.url), 'utf8'));
  return historicalStartOptionFromSummary(scenarioId, historicalStartSummary({ meta: pkg.scenario, data: pkg.data }));
}));
const polityName = (options, scenarioId) => options.find(o => o.scenarioId === scenarioId).polities[0].name;
const shape = groups => groups.map(g => [g.labelSv, g.eras.map(e => [e.labelSv, e.rows.map(r => r.polityName)])]);
const keys = groups => groups.flatMap(g => g.eras.flatMap(e => e.rows.map(r => r.key)));

test('a blank query groups every playable polity by region, then era, then date', () => {
  const options = shippedOptions();
  const rows = historicalStartRows(options);
  const expected = [
    ['Europa', [['Tidig medeltid', ['Bysantinska riket', 'Emiratet Córdoba', 'Furstendömet Benevento', 'Karls rike (karolingiska riket)', 'Kungariket Asturien', 'Kyrkostaten']],
      ['Högmedeltid', ['Frankrike', polityName(options, 'default')]]]],
    ['Mellanöstern och Nordafrika', [['Bronsålder', [polityName(options, 'egypt-3000bc')]], ['Tidig medeltid', ['Abbasidiska kalifatet', 'Aghlabidiska emiratet']], ['Högmedeltid', ['Almohaderna']]]],
    // Charlemagne 1.5.0 adds the seat-marker realms: the Uyghur Khaganate in Central Asia, Copán and Aguateca in the Americas.
    ['Centralasien', [['Tidig medeltid', ['Uiguriska khaganatet']]]],
    ['Östasien', [['Tidig medeltid', ['Silla', 'Tangriket']]]],
    ['Sydostasien', [['Högmedeltid', ['Khmerriket']]]],
    ['Amerika', [['Tidig medeltid', ['Aguateca', 'Copán']]]],
  ];
  assert.deepEqual(shape(groupHistoricalStartRows(rows, '')), expected);
  assert.deepEqual(shape(groupHistoricalStartRows(rows, '   ')), expected);
  assert.deepEqual(shape(groupHistoricalStartRows(rows, undefined)), expected);
});

test('a row carries the polity, its start, era and ruler', () => {
  const papal = historicalStartRows(shippedOptions()).find(r => r.key === 'charlemagne-800/papal-states');
  assert.equal(papal.scenarioId, 'charlemagne-800'); assert.equal(papal.polityId, 'papal-states');
  assert.equal(papal.polityName, 'Kyrkostaten'); assert.equal(papal.eraLabelSv, '800 e.Kr.');
  assert.equal(papal.eraId, 'early-middle-ages'); assert.equal(papal.regionId, 'europe');
  assert.equal(papal.rulerName, 'Leo III'); assert.equal(papal.date, '0800-12-25');
  assert.ok(papal.rulerOrigin);
  assert.ok(papal.searchText.includes('kyrkostaten') && papal.searchText.includes('leo iii') && papal.searchText.includes('tidig medeltid'));
});

test('a row names the polity kind for every kind but a state, and the search finds it', () => {
  const options = shippedOptions();
  const base = options.find(o => o.scenarioId === 'charlemagne-800');
  const city = { ...base, scenarioId: 'city', polities: [{ ...base.polities[1], id: 'venice', name: 'Venedig', kind: 'city-state' }] };
  const rows = historicalStartRows([...options, city]);
  assert.equal(rows.find(r => r.key === 'city/venice').kindLabelSv, 'stadsstat');
  assert.equal(rows.find(r => r.key === 'charlemagne-800/papal-states').kindLabelSv, '');
  // Every shipped polity is a state but the three seat-marker realms of Charlemagne 1.5.0.
  const shippedKinds = Object.fromEntries(options.flatMap(o => o.polities).filter(p => p.kind !== 'state').map(p => [p.id, p.kind]));
  assert.deepEqual(shippedKinds, { copan: 'city-state', aguateca: 'city-state', 'uyghur-khaganate': 'confederation' });
  assert.equal(rows.find(r => r.key === 'charlemagne-800/uyghur-khaganate').kindLabelSv, 'förbund');
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'stadsstat')).sort(), ['charlemagne-800/aguateca', 'charlemagne-800/copan', 'city/venice']);
});

test('search ignores case, diacritics and stray whitespace', () => {
  const rows = historicalStartRows(shippedOptions());
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'leo')), ['charlemagne-800/papal-states']);
  for (const query of ['kyrko', 'KYRKO', 'Kyrkostaten ', '  kyrko  ']) {
    assert.ok(keys(groupHistoricalStartRows(rows, query)).includes('charlemagne-800/papal-states'), query);
  }
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'Högmedeltid')), keys(groupHistoricalStartRows(rows, 'hogmedeltid')));
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'Högmedeltid')), ['default/france-capetian', 'default/johns-realms', 'default/almohad', 'default/khmer-angkor']);
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'Bronsålder')), keys(groupHistoricalStartRows(rows, 'bronsalder')));
  assert.deepEqual(groupHistoricalStartRows(rows, 'zzz'), []);
});

test('a polity with no region entry lands under Övriga, last', () => {
  const options = shippedOptions();
  const egypt = options.find(o => o.scenarioId === 'egypt-3000bc');
  const stray = { ...egypt, scenarioId: 'imported', polities: [{ ...egypt.polities[0], id: 'invented-polity', name: 'Påhittat rike', regionId: undefined }] };
  const groups = groupHistoricalStartRows(historicalStartRows([...options, stray]), '');
  assert.deepEqual(groups.map(g => g.regionId), ['europe', 'mena', 'central-asia', 'east-asia', 'southeast-asia', 'americas', 'other']);
  assert.equal(groups.at(-1).labelSv, 'Övriga');
  assert.deepEqual(keys([groups.at(-1)]), ['imported/invented-polity']);
});

test('rows in one era sort by date, then by polity name in Swedish order', () => {
  const base = shippedOptions().find(o => o.scenarioId === 'charlemagne-800');
  const later = { ...base, scenarioId: 'later', date: '0900-01-01', polities: [{ ...base.polities[0], id: 'a-later', name: 'Aachen' }] };
  const sameDay = { ...base, scenarioId: 'same', polities: [{ ...base.polities[1], id: 'o-same', name: 'Österrike' }, { ...base.polities[1], id: 'z-same', name: 'Zeeland' }] };
  const groups = groupHistoricalStartRows(historicalStartRows([later, sameDay, base]), '');
  assert.deepEqual(groups[0].eras[0].rows.map(r => r.polityName), ['Bysantinska riket', 'Emiratet Córdoba', 'Furstendömet Benevento',
    'Karls rike (karolingiska riket)', 'Kungariket Asturien', 'Kyrkostaten', 'Zeeland', 'Österrike', 'Aachen']);
});

// In English mode the page shows each field in English, so the search has to find what the player reads.
test('the search also reads each field as the page shows it, through the translate function it is given', () => {
  const options = shippedOptions();
  const english = { Kyrkostaten: 'Papal States', 'Tidig medeltid': 'Early Middle Ages', '800 e.Kr.': '800 CE', 'Leo III': 'Leo III' };
  const asked = [];
  const translate = text => { asked.push(text); return english[text] ?? text; };
  const rows = historicalStartRows(options, translate);
  const papal = rows.find(r => r.key === 'charlemagne-800/papal-states');
  assert.ok(papal.searchText.includes('papal states') && papal.searchText.includes('kyrkostaten'), 'both readings');
  assert.ok(papal.searchText.includes('800 ce') && papal.searchText.includes('early middle ages'));
  assert.equal(papal.searchText.split('leo iii').length, 2, 'a field that reads the same is there once');
  assert.equal(papal.polityName, 'Kyrkostaten', 'the row itself keeps the source text; the page translates it');
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'Papal')), ['charlemagne-800/papal-states']);
  assert.deepEqual(keys(groupHistoricalStartRows(rows, 'kyrko')), ['charlemagne-800/papal-states'], 'the Swedish still matches');
  assert.equal(keys(groupHistoricalStartRows(rows, 'early middle')).length, rows.filter(r => r.eraId === 'early-middle-ages').length);
  assert.ok(asked.every(text => typeof text === 'string' && text), 'only fields with text are asked about');
});

test('without a translate function, or with one that answers nothing, the search reads the source text alone', () => {
  const options = shippedOptions();
  const plain = historicalStartRows(options);
  assert.deepEqual(keys(groupHistoricalStartRows(plain, 'Papal')), []);
  for (const translate of [() => null, () => undefined, () => '', () => 7]) {
    assert.deepEqual(historicalStartRows(options, translate).map(r => r.searchText), plain.map(r => r.searchText));
  }
});

// The Atlas list: a start, then its regions, then its realms by name; the starts in date order.
test('the Atlas grouping puts each start in date order over its regions, and the search filters it the same way', () => {
  const options = shippedOptions();
  const rows = historicalStartRows(options);
  const atlas = groupStartRowsByStart(rows, '');
  assert.deepEqual(atlas.map(s => [s.scenarioId, s.labelSv, s.eraLabelSv]), [
    ['egypt-3000bc', options.find(o => o.scenarioId === 'egypt-3000bc').label, 'Bronsålder'],
    ['charlemagne-800', '800 e.Kr.', 'Tidig medeltid'],
    ['default', '1200 e.Kr.', 'Högmedeltid'],
  ]);
  assert.deepEqual(atlas[1].regions.map(r => [r.labelSv, r.rows.map(row => row.polityName)]), [
    ['Europa', ['Bysantinska riket', 'Emiratet Córdoba', 'Furstendömet Benevento', 'Karls rike (karolingiska riket)', 'Kungariket Asturien', 'Kyrkostaten']],
    ['Mellanöstern och Nordafrika', ['Abbasidiska kalifatet', 'Aghlabidiska emiratet']],
    ['Centralasien', ['Uiguriska khaganatet']],
    ['Östasien', ['Silla', 'Tangriket']],
    ['Amerika', ['Aguateca', 'Copán']],
  ]);
  const atlasKeys = groups => groups.flatMap(s => s.regions.flatMap(r => r.rows.map(row => row.key)));
  assert.equal(atlasKeys(atlas).length, rows.length);
  for (const query of ['leo', 'Högmedeltid', 'bronsalder', 'zzz']) {
    assert.deepEqual(atlasKeys(groupStartRowsByStart(rows, query)).sort(), keys(groupHistoricalStartRows(rows, query)).sort(), query);
  }
  assert.deepEqual(groupStartRowsByStart(rows, 'zzz'), []);
});
