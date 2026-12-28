import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { SEAT_MARKER_SOURCES_800,SEAT_MARKER_PLAYABLES_800,SEAT_MARKER_MAP_ONLY_800,SEAT_MARKER_POLITIES_800 } from './seat-marker-courts.mjs';

const readJson = url => JSON.parse(readFileSync(url,'utf8'));
const research = name => readJson(new URL(`../../../docs/research/world-cultures/${name}`,import.meta.url));
const pkgFile = name => readJson(new URL(`./charlemagne-800/${name}`,import.meta.url));
const d2 = research('d2-maya-ad800.json'), d3 = research('d3-steppe-collective-rule.json');
const D2_REVIEW = 'Independent review recorded in docs/research/world-cultures/d2-maya-ad800.json.';
const D3_REVIEW = 'Independent review recorded in docs/research/world-cultures/d3-steppe-collective-rule.json, 24 of 24 claims confirmed.';
const fromD2 = s => ({ title: s.title,institution: s.institution,url: s.url,locator: s.locator,retrievedAt: s.retrievedOn,license: s.reuseRights,
  chronology: s.chronologyAsWorded,uncertainty: s.scopedClaim,review: D2_REVIEW });
const fromD3 = s => ({ title: s.title,institution: s.institution,url: s.url,locator: s.locator,retrievedAt: s.retrievedAt,license: s.license,
  chronology: [...s.chronology.asWorded,s.chronology.conversion].filter(Boolean).join('; '),uncertainty: s.uncertainty,review: D3_REVIEW });
const REQUIRED = ['tgn-copan','tgn-aguateca','tgn-tikal','tgn-calakmul','tgn-palenque','calvin2012','barrois2011','inomata1997','mcneil2013',
  'd3-tgn-8711890','d3-mackerras','d3-dai-capital','d3-iranica-inscription','d3-thierry'];
const uyghurClaim = id => d3.cases.find(c => c.caseId === 'uyghur-khaganate-800').claims.find(c => c.id === id);
const mayaClaim = id => d2.claims.find(c => c.id === id);
// [polityId, settlement id, research seat coordinates]; the region of each settlement is in SEAT_REGIONS.
const SEATS = [
  ['copan','copan-site',d2.cases.find(c => c.id === 'copan').seat.coordinates],
  ['aguateca','aguateca-site',d2.cases.find(c => c.id === 'aguateca').seat.coordinates],
  ['uyghur-khaganate','ordu-baliq',uyghurClaim('u-seat').value.coordinates],
  ['tikal','tikal-site',d2.cases.find(c => c.id === 'tikal').seat.coordinates],
  ['calakmul','calakmul-site',d2.cases.find(c => c.id === 'calakmul').seat.coordinates],
  ['palenque','palenque-site',d2.cases.find(c => c.id === 'palenque').seat.coordinates],
];
const SEAT_REGIONS = { 'copan-site': 'physical-1199','aguateca-site': 'physical-1199','ordu-baliq': 'physical-1380','tikal-site': 'physical-1199','calakmul-site': 'physical-1199','palenque-site': 'physical-1199' };
// [polityId, ruler id, ruler name, office, birth date, courtier place, staff name, identity, survival, kinship]
const COURTS = [
  ['copan','yax-pasaj-chan-yopaat','Yax Pasaj Chan Yopaat','Härskare','0745-01-01','Copán','Hovfolk i Copán',['sourced',['calvin2012']],['uncertain',['calvin2012','mcneil2013']],['sourced',['calvin2012']]],
  ['aguateca','tan-te-kinich','Tan Te’ K’inich','Härskare','0750-01-01','Aguateca','Hovfolk i Aguateca',['sourced',['barrois2011']],['uncertain',['barrois2011']],['uncertain',['inomata1997']]],
  ['uyghur-khaganate','huaixin','Huaixin','Khagan','0755-01-01','Ordu-Baliq','Hovfolk i Ordu-Baliq',['sourced',['d3-mackerras']],['sourced',['d3-mackerras']],['uncertain',['d3-mackerras']]],
];
const built = () => pkgFile('scenario.json').data.world.historicalScenario;

test('each seat-marker source maps its research record field by field',() => {
  for (const id of REQUIRED) assert.ok(Object.hasOwn(SEAT_MARKER_SOURCES_800,id),id);
  for (const [id,record] of Object.entries(SEAT_MARKER_SOURCES_800)) {
    const maya = d2.sources.find(s => s.id === id);
    assert.deepEqual(record,maya ? fromD2(maya) : fromD3(d3.sources[id]),id);
  }
});

test('the seat-marker module lists its playables, map-only settlements and polity records in the ids table order',() => {
  assert.deepEqual(SEAT_MARKER_PLAYABLES_800.map(p => [p.polityId,p.seat.id,p.successionLaw]),[['copan','copan-site','elective'],['aguateca','aguateca-site','elective'],['uyghur-khaganate','ordu-baliq','elective']]);
  assert.deepEqual(SEAT_MARKER_MAP_ONLY_800.map(s => [s.id,s.polityId]),[['tikal-site','tikal'],['calakmul-site','calakmul'],['palenque-site','palenque']]);
  assert.deepEqual(SEAT_MARKER_POLITIES_800.map(p => [p.id,p.kind,p.boundary,p.territory]),
    [['copan','city-state'],['aguateca','city-state'],['uyghur-khaganate','confederation'],['tikal','city-state'],['calakmul','city-state'],['palenque','city-state']].map(([id,kind]) => [id,kind,'uncertain',{ mode: 'seat-marker' }]));
  for (const p of SEAT_MARKER_POLITIES_800.filter(p => p.id !== 'uyghur-khaganate')) {
    assert.equal(p.noteSv,d2.cases.find(c => c.id === p.id).noteSv,p.id);
    assert.deepEqual(p.sourceIds,mayaClaim(`d2-800-${p.id}-seat`).sourceRefs.map(r => r.sourceId),p.id);
  }
  const uyghur = SEAT_MARKER_POLITIES_800.find(p => p.id === 'uyghur-khaganate');
  assert.deepEqual(uyghur.sourceIds,[...new Set([...uyghurClaim('u-form').sourceIds,...uyghurClaim('u-seat').sourceIds])]);
  assert.equal(uyghur.nameSv,'Uiguriska khaganatet');
});

test('each seat-marker settlement sits at its Getty point in its unowned region',() => {
  const h = built(), regions = pkgFile('regions.geojson');
  for (const [polityId,id,coordinates] of SEATS) {
    const s = h.settlements.find(x => x.id === id);
    assert.ok(s,id);
    assert.deepEqual([s.polityId,s.placement,s.regionId],[polityId,'marker',SEAT_REGIONS[id]],id);
    assert.deepEqual(s.coordinates,coordinates,id);
    const region = regions.features.find(f => f.properties.id === s.regionId);
    assert.equal(region.properties.owner,'',id);
    assert.equal(booleanPointInPolygon(s.coordinates,region),true,id);
    assert.equal(s.sourceIds.filter(sourceId => /^ODC-By-1\.0/.test(h.sources[sourceId].license)).length,1,id);
  }
  const cities = pkgFile('cities.geojson').features;
  for (const [,id] of SEATS) assert.equal(cities.find(f => f.id === id).properties.marker,true,id);
  assert.equal(cities.filter(f => f.properties.marker).length,SEATS.length);
});

test('the three courts carry their documented rulers, generated courtiers and staff names',() => {
  const h = built();
  for (const [polityId,rulerId,rulerName,office,bornAt,place,staffNameSv,identity,survival,kinship] of COURTS) {
    const court = h.courtSeeds[polityId], ruler = court.people.find(p => p.id === rulerId);
    assert.equal(court.rulerId,rulerId,polityId);
    assert.deepEqual([ruler.name,ruler.bornAt,ruler.identityOrigin],[rulerName,bornAt,'documented'],polityId);
    assert.equal(court.offices.find(o => o.id === 'ruler').name,office,polityId);
    const courtiers = court.people.filter(p => p.id.startsWith('generated-courtier-'));
    assert.deepEqual(courtiers.map(p => p.name),['Härförare','Kansler','Präst'].map(o => `${o} i ${place} (genererad)`),polityId);
    for (const p of courtiers) assert.deepEqual([p.identityOrigin,p.originLabelSv],['generated','Genererad person'],p.id);
    assert.equal(court.staffNameSv,staffNameSv,polityId);
    assert.equal(court.successionLaw,'elective',polityId);
    const statusOf = c => [c.status,c.sourceIds];
    assert.deepEqual(statusOf(ruler.claims.identity),identity,polityId);
    assert.deepEqual(statusOf(ruler.claims.survival),survival,polityId);
    assert.deepEqual(statusOf(ruler.claims.kinship),kinship,polityId);
    assert.equal(ruler.claims.bornAt.status,'generated',polityId);
    assert.ok(court.mechanics.noteSv.startsWith(h.courtSeeds['carolingian-realm'].mechanics.noteSv + ' Valordningen är en spelregel.'),polityId);
    assert.match(court.contextSv,new RegExp(rulerName),polityId);
    assert.match(court.contextSv,new RegExp(h.settlements.find(s => s.id === court.seatId).nameSv),polityId);
    assert.equal(court.religions.length,1,polityId);
    assert.equal(court.religions[0].claims.identity.status,'generated',polityId);
    assert.equal(court.religions[0].leaderId,'generated-courtier-3',polityId);
    assert.equal(Object.hasOwn(court.religions[0],'tradition'),false,polityId);
  }
  assert.match(h.courtSeeds['uyghur-khaganate'].mechanics.noteSv,/regelbundet råd som väljer efter förmåga/);
  assert.equal(Object.hasOwn(h.courtSeeds['papal-states'],'staffNameSv'),false);
});

// The ruling family and generated religion of each court, as the ids table names them.
const COURT_IDS = [
  ['copan','yax-pasaj-household','Yax Pasajs hushåll','copan-court-faith','Hovets religion i Copán'],
  ['aguateca','tan-te-kinich-household','Tan Te’ K’inichs hushåll','aguateca-court-faith','Hovets religion i Aguateca'],
  ['uyghur-khaganate','huaixin-household','Huaixins hushåll','uyghur-court-faith','Hovets religion i Ordu-Baliq'],
];
test('each court has the family and religion of the ids table',() => {
  const h = built();
  for (const [polityId,familyId,familyName,religionId,religionName] of COURT_IDS) {
    const court = h.courtSeeds[polityId], ruler = court.people.find(p => p.id === court.rulerId);
    assert.deepEqual(court.families.filter(f => f.id === familyId).map(f => [f.name,f.headId]),[[familyName,court.rulerId]],polityId);
    assert.deepEqual([ruler.familyId,ruler.religionId],[familyId,religionId],polityId);
    assert.deepEqual(court.religions.map(r => [r.id,r.name]),[[religionId,religionName]],polityId);
    assert.equal(court.cities[0].familyId,familyId,polityId);
  }
});

test('Copán and Aguateca show uncertain survival, Huaixin sourced survival',() => {
  const h = built(), survival = (polityId,id) => h.courtSeeds[polityId].people.find(p => p.id === id).claims.survival.status;
  assert.deepEqual([survival('copan','yax-pasaj-chan-yopaat'),survival('aguateca','tan-te-kinich'),survival('uyghur-khaganate','huaixin')],['uncertain','uncertain','sourced']);
});

test('Aguateca\'s seat note names the late attack and both Getty countries',() => {
  const seat = built().settlements.find(s => s.id === 'aguateca-site'), note = seat.noteSv;
  assert.match(note,/700-talet/);
  assert.match(note,/angrepp/);
  assert.match(note,/Mexiko/);
  assert.match(note,/Guatemala/);
  assert.ok(seat.sourceIds.includes('inomata1997'));
});
