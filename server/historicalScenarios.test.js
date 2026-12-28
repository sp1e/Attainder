import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { FAITH_TRADITIONS, validateHistoricalCourt, validateHistoricalScenario } from './historicalScenarios.js';
import { prepareHistoricalCampaignStart, validatePlayableScenario } from './historicalPreparation.js';
import { createHistoricalCharacterSystem } from './characters/scenarioSeed.js';
import { getCharacterPresentation } from './characters/index.js';
import { historicalStartOption } from '../src/runtime/historicalStartOptions.js';
import { ENGINE_LIMIT_TEXT_SV } from './seed/historical/dossier-courts.mjs';

const DATE = '0800-12-25', POLITY = 'carolingian-realm', PAPAL = 'papal-states', ID = 'charlemagne-800';
const seedFile = name => new URL(`./seed/historical/${name}`,import.meta.url);
const readJson = name => JSON.parse(readFileSync(seedFile(name),'utf8'));
const review = readJson('ad800-review.json');
const loadPackage = () => {
  const bundle = readJson(`${ID}/scenario.json`);
  const regions = readJson(`${ID}/regions.geojson`), cities = readJson(`${ID}/cities.geojson`);
  const assetManifest = readJson(`${ID}/manifest.json`);
  const { game,world } = bundle.data, h = world.historicalScenario;
  return { bundle,regions,cities,assetManifest,game,world,h,court: h.courtSeeds[POLITY] };
};
const validate = input => validateHistoricalScenario(input,{ date: DATE,polityId: POLITY });
const regional = ids => ids.map(id => `regional-${id}`);
const ownersAt = (regions,point) => regions.features.filter(f => f.properties.owner && booleanPointInPolygon(point,f)).map(f => f.properties.owner);
const reviewPerson = id => review.people.find(p => p.id === id);
const personIn = (court,id) => court.people.find(p => p.id === id);
const COURT_IDS = ['karl','karl-den-yngre','pippin-av-italien','ludvig-av-akvitanien','rotrud'];
const UNCERTAIN_IDS = ['berta','gisela','teoderada','hiltrud','ruodhaid'];
const DOCUMENTED_IDS = [...COURT_IDS,...UNCERTAIN_IDS];
// The reviewed dossier polities, in dossier order after Karls rike and Kyrkostaten: [id, name, ruler, law, seat].
const DOSSIER_POLITIES = [
  ['tang-empire','Tangriket','dezong','primogeniture','changan'],['abbasid-caliphate','Abbasidiska kalifatet','harun-ar-rashid','merit','raqqa'],
  ['byzantine-empire','Bysantinska riket','eirene-of-athens','merit','constantinople'],['silla','Silla','aejang','primogeniture','gyeongju'],
  ['emirate-of-cordoba','Emiratet Córdoba','al-hakam-i','primogeniture','cordoba'],['aghlabid-emirate','Aghlabidiska emiratet','ibrahim-ibn-al-aghlab','primogeniture','kairouan'],
  ['kingdom-of-asturias','Kungariket Asturien','alfonso-ii-asturias','elective','oviedo'],['duchy-of-benevento','Furstendömet Benevento','grimoald-iii-benevento','merit','benevento'],
];
const SEAT_MARKER_COURTS = ['copan','aguateca','uyghur-khaganate'];
const PLAYABLE_IDS = [POLITY,PAPAL,...DOSSIER_POLITIES.map(([id]) => id),...SEAT_MARKER_COURTS];
const dossier = readJson('courts/ad800-courts.json');
const dossierPolity = id => dossier.polities.find(p => p.polityId === id);

test('the package validates for its bookmark and carries the reviewed names',() => {
  const input = loadPackage(), { h,game,bundle } = input;
  assert.deepEqual(validate(input),{ ok: true,contentId: ID,contentVersion: '1.5.0',date: DATE,polityId: POLITY });
  assert.equal(h.bookmarkDate,DATE);
  assert.equal(game.country,POLITY);
  assert.deepEqual(h.playablePolityIds,PLAYABLE_IDS);
  assert.equal(h.polities.find(p => p.id === POLITY).nameSv,'Karls rike (karolingiska riket)');
  assert.equal(bundle.scenario.id,ID);
  assert.equal(bundle.scenario.name,'Karls rike (karolingiska riket), 800 e.Kr.');
});

test('every playable polity passes both validators, and polity order follows the source features',() => {
  const input = loadPackage(), { h } = input;
  for (const polityId of h.playablePolityIds) {
    assert.deepEqual(validateHistoricalScenario(input,{ date: DATE,polityId }),{ ok: true,contentId: ID,contentVersion: '1.5.0',date: DATE,polityId });
    assert.equal(validateHistoricalCourt(h,{ date: DATE,polityId }).ok,true,polityId);
  }
  // Polity colours are assigned by list position, so the Papal States and seat-marker additions must not move any polity.
  assert.deepEqual(h.polities.map(p => p.id),[...new Set([POLITY,...review.mapMappings.map(m => m.polityId)]),...SEAT_MARKER_COURTS,'tikal','calakmul','palenque']);
  const papal = review.mapMappings.find(m => m.polityId === PAPAL);
  assert.deepEqual(h.polities.find(p => p.id === PAPAL),{ id: PAPAL,nameSv: 'Kyrkostaten',sourceIds: ['hbm',...regional(papal.sourceIds)],boundary: 'approximate',noteSv: papal.noteSv,kind: 'state' });
  assert.equal(h.courtSeeds[POLITY].successionLaw,undefined);
});

test('features 151 and 221 share one owner, one polity record and one seat',() => {
  const { regions,h,world,court } = loadPackage();
  const owner = i => regions.features.find(f => f.properties.id === `hbm-ad800-${i}`)?.properties.owner;
  assert.equal(owner(151),POLITY);
  assert.equal(owner(221),POLITY);
  assert.equal(h.polities.filter(p => p.id === POLITY).length,1);
  assert.equal(new Set(h.polities.map(p => p.id)).size,h.polities.length);
  assert.equal(Object.keys(world.polityOverrides).filter(id => id === POLITY).length,1);
  assert.deepEqual(h.settlements.filter(s => s.polityId === POLITY).map(s => s.id),['aachen']);
  assert.equal(court.seatId,'aachen');
  assert.deepEqual(court.cities.map(c => c.id),['aachen']);
});

test('ownership follows mapMappings and nothing else',() => {
  const { regions,h } = loadPackage();
  const owned = regions.features.filter(f => f.properties.owner);
  assert.deepEqual(owned.map(f => [f.properties.id,f.properties.owner]).sort(),
    review.mapMappings.map(m => [`hbm-ad800-${m.index}`,m.polityId]).sort());
  for (const m of review.mapMappings) {
    const feature = owned.find(f => f.properties.id === `hbm-ad800-${m.index}`);
    assert.equal(feature.properties.historical.noteSv.startsWith(m.noteSv),true,`note of ${m.index}`);
    assert.deepEqual(feature.properties.historical.sourceIds,['hbm',...regional(m.sourceIds)]);
  }
  assert.equal(h.regionReview.length,review.allFeatures.length);
  for (const row of h.regionReview) {
    assert.equal(row.classification,review.allFeatures[row.sourceIndex].status);
    assert.equal(row.ownerPolityId,review.allFeatures[row.sourceIndex].approvedOwnerPolityId);
    for (const id of row.sourceIds) assert.ok(Object.hasOwn(h.sources,id),id);
  }
});

test('regression points fall inside their reviewed owners',() => {
  const { regions } = loadPackage();
  for (const row of review.sourceBasedGeometryRegression) {
    const mapping = review.mapMappings.find(m => m.index === row.expectedSourceFeatureIndex);
    assert.deepEqual(ownersAt(regions,row.longitudeLatitude),[mapping.polityId],row.site);
  }
  assert.deepEqual(ownersAt(regions,review.seat.coordinates),[POLITY]);
  for (const [name,point,owner] of [['Constantinople',[28.95,41.02],'byzantine-empire'],['Córdoba',[-4.78,37.88],'emirate-of-cordoba'],['Baghdad',[44.39,33.31],'abbasid-caliphate']])
    assert.deepEqual(ownersAt(regions,point),[owner],name);
});

test('the seat is Aachen at the Getty coordinate and the note puts Charles in Rome',() => {
  const { h,cities } = loadPackage();
  const seat = h.settlements.find(s => s.id === 'aachen'), rome = h.settlements.find(s => s.id === 'rome');
  assert.deepEqual(seat.coordinates,review.seat.coordinates);
  assert.equal(seat.noteSv,review.seat.noteSv);
  assert.match(seat.noteSv,/på bokmärkets dag var han i Rom/);
  assert.equal(seat.nameSv,'Aachen');
  assert.deepEqual(rome.coordinates,review.settlements[0].coordinates);
  assert.equal(rome.polityId,'papal-states');
  // The reviewed wording from docs/development/RESEARCH-STATUS.md, "Rome and shared AD 800 context".
  assert.equal(rome.noteSv,'Ungefärlig ortsmarkör från Getty. Staden hör till påvens område på kartan. Karls rike har Aachen som spelsäte och Kyrkostaten har Rom. Karl var här på bokmärkets dag. Titeln patricius gav den dagen vika för kejsartiteln.');
  assert.deepEqual(rome.sourceIds,['rome',...regional(review.settlements[0].sourceIds.slice(1))]);
  // Rome is both a listed settlement and the Papal States seat; it appears once and carries the seat flag, as every court seat does.
  assert.deepEqual(h.settlements.map(s => s.id),['aachen',...DOSSIER_POLITIES.map(([,,,,seat]) => seat),'copan-site','aguateca-site','ordu-baliq','rome','tikal-site','calakmul-site','palenque-site']);
  const seats = Object.fromEntries(cities.features.map(f => [f.id,f.properties.seat]));
  // Every court seat carries the seat flag; the map-only markers Tikal, Calakmul and Palenque have no court.
  const mapOnly = ['tikal-site','calakmul-site','palenque-site'];
  assert.deepEqual(seats,Object.fromEntries(h.settlements.map(s => [s.id,!mapOnly.includes(s.id)])));
});

test('the court holds exactly the ruled people',() => {
  const { court } = loadPackage();
  const documented = court.people.filter(p => p.identityOrigin === 'documented').map(p => p.id);
  assert.deepEqual([...documented].sort(),[...DOCUMENTED_IDS].sort());
  assert.deepEqual(court.people.filter(p => p.identityOrigin === 'generated').map(p => p.id),['generated-courtier-1','generated-courtier-2','generated-courtier-3']);
  assert.equal(personIn(court,'pippin-puckelryggen'),undefined);
  assert.equal(court.rulerId,'karl');
  assert.equal(court.offices.find(o => o.id === 'ruler').name,'Kejsare');
  for (const id of ['general','chancellor','priest']) {
    const office = court.offices.find(o => o.id === id);
    assert.equal(office.claims.identity.status,'generated');
    assert.equal(personIn(court,office.holderId).identityOrigin,'generated');
  }
  assert.equal(court.families.length,4);
  for (const family of court.families.filter(f => f.id !== 'royal-house')) {
    assert.match(family.name,/genererat/);
    assert.equal(family.claims.identity.status,'generated');
  }
  for (const person of court.people.filter(p => p.identityOrigin === 'generated')) assert.match(person.name,/\(genererad\)/);
});

test('each documented person has source IDs behind the identity claim',() => {
  const { court,h } = loadPackage();
  for (const id of DOCUMENTED_IDS) {
    const person = personIn(court,id), reviewed = reviewPerson(id);
    assert.equal(person.name,reviewed.nameSv);
    assert.equal(person.originLabelSv,reviewed.originLabelSv);
    assert.equal(person.claims.identity.status,'sourced');
    assert.ok(person.claims.identity.sourceIds.length > 0,id);
    assert.deepEqual([...person.claims.identity.sourceIds].sort(),regional(reviewed.sourceIds).sort(),id);
    for (const claim of Object.values(person.claims)) for (const source of claim.sourceIds) assert.ok(Object.hasOwn(h.sources,source),`${id}: ${source}`);
  }
});

test('survival of the five daughters stays uncertain in the review wording',() => {
  const { court } = loadPackage();
  for (const id of UNCERTAIN_IDS) {
    const person = personIn(court,id), reviewed = reviewPerson(id);
    assert.equal(reviewed.aliveOnBookmark,'uncertain');
    assert.deepEqual(person.claims.survival,{ status: 'uncertain',noteSv: reviewed.uncertaintySv,sourceIds: regional(reviewed.sourceIds) });
  }
  for (const id of COURT_IDS) assert.equal(personIn(court,id).claims.survival,undefined);
});

test('the anointed kings rank ahead of Rotrud in the succession',() => {
  const { h,court } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,seed: 9 });
  const order = getCharacterPresentation(state).succession.candidates.map(c => c.id);
  assert.deepEqual(order.slice(0,4),['karl-den-yngre','pippin-av-italien','ludvig-av-akvitanien','rotrud']);
  assert.equal(court.people.find(p => p.id === 'rotrud').claims.bornAt.status,'generated');
});

test('the character system keeps the survival claim public',() => {
  const { h } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,seed: 9 });
  assert.equal(state.people.berta.historicalOrigin.claims.survival.status,'uncertain');
  assert.equal(state.people.berta.historicalOrigin.claims.survival.noteSv,reviewPerson('berta').uncertaintySv);
});

test('kinship uses living parents and states the dead parent in text',() => {
  const { court } = loadPackage();
  for (const id of ['karl-den-yngre','pippin-av-italien','ludvig-av-akvitanien','rotrud','berta','gisela']) {
    const person = personIn(court,id);
    assert.deepEqual(person.legalParentIds,['karl']);
    assert.equal(person.claims.legalParentIds.status,'sourced');
    assert.match(person.claims.kinship.noteSv,/Hildegard/);
  }
  for (const id of ['teoderada','hiltrud']) assert.match(personIn(court,id).claims.kinship.noteSv,/Fastrada/);
  assert.deepEqual(personIn(court,'ruodhaid').legalParentIds,['karl']);
  assert.deepEqual(personIn(court,'karl').legalParentIds,[]);
  assert.match(personIn(court,'karl').claims.kinship.noteSv,/Bertrada/);
  assert.equal(personIn(court,'karl').claims.kinship.status,'sourced');
});

test('the bookmark court contradicts no sourced death',() => {
  const { court,h } = loadPackage();
  const dead = review.people.filter(p => p.aliveOnBookmark === false).map(p => p.id);
  assert.deepEqual(dead,['liutgard','hildegard','fastrada','bertrada']);
  const ids = new Set(court.people.map(p => p.id));
  for (const id of dead) assert.ok(!ids.has(id),`${id} died before the bookmark`);
  for (const name of ['Liutgard','Hildegard','Fastrada','Bertrada']) assert.ok(!court.people.some(p => p.name.includes(name)),name);
  const karl = personIn(court,'karl');
  assert.deepEqual(karl.spouseIds,[]);
  assert.equal(court.people.filter(p => p.spouseIds.length).length,0);
  assert.match(karl.claims.spouseIds.noteSv,/Liutgard/);
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,seed: 9 });
  assert.equal(state.people.karl.spouseId,null);
});

test('birth values stay labelled and contradict no sourced fact',() => {
  const { court } = loadPackage();
  const born = id => personIn(court,id).bornAt;
  const year = id => Number(born(id).slice(0,4));
  for (const person of court.people) {
    const reviewed = reviewPerson(person.id), claim = person.claims.bornAt;
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(person.bornAt),person.id);
    assert.notEqual(claim.status,'sourced',person.id);
    assert.match(claim.noteSv,/spelvärde/,person.id);
    if (reviewed && reviewed.birth.asWorded === null) { assert.equal(claim.status,'generated',person.id); assert.deepEqual(claim.sourceIds,[],person.id); }
    if (reviewed?.birth.asWorded?.startsWith('Inget datum')) { assert.equal(claim.status,'generated',person.id); assert.ok(claim.noteSv.includes(reviewed.birth.asWorded),person.id); }
  }
  for (const id of ['karl','ludvig-av-akvitanien']) {
    const claim = personIn(court,id).claims.bornAt, reviewed = reviewPerson(id);
    assert.equal(claim.status,'uncertain',id);
    assert.ok(claim.noteSv.includes(reviewed.birth.asWorded),id);
    assert.deepEqual(claim.sourceIds,regional(reviewed.birth.sourceIds),id);
  }
  // Einhard: seventy-second year of life at death on 28 January 814.
  assert.ok(born('karl') >= '0742-01-28' && born('karl') <= '0743-01-28');
  assert.ok(born('karl-den-yngre') < born('pippin-av-italien') && born('karl-den-yngre') < born('ludvig-av-akvitanien'),'eldest son');
  for (const id of ['pippin-av-italien','ludvig-av-akvitanien']) assert.ok(year(id) <= 781,`${id} was anointed king in 781`);
  for (const id of ['karl-den-yngre','pippin-av-italien','ludvig-av-akvitanien']) assert.ok(800 - year(id) >= 19,`${id} holds an adult role in 800`);
  for (const id of ['berta','gisela']) assert.ok(born('rotrud') < born(id),'elder daughter');
  assert.ok(year('gisela') <= 781,'baptised at Milan in 781');
  for (const id of ['karl-den-yngre','pippin-av-italien','ludvig-av-akvitanien','rotrud','berta','gisela']) assert.ok(born(id) <= '0783-04-30',`${id}: Hildegard died in 783`);
  for (const id of ['teoderada','hiltrud']) assert.ok(born(id) > '0783-07-12' && year(id) <= 794,`${id}: Fastrada married 783, died 794`);
  for (const id of DOCUMENTED_IDS.slice(1)) assert.ok(year(id) - year('karl') >= 18,`${id} is younger than an adult Charles`);
});

test('validateHistoricalScenario refuses a person whose birth date or kinship lacks a claim',() => {
  for (const [name,mutate] of [
    ['documented birth',c => { delete personIn(c,'karl').claims.bornAt; }],
    ['generated birth',c => { delete personIn(c,'rotrud').claims.bornAt; }],
    ['generated courtier birth',c => { delete personIn(c,'generated-courtier-1').claims.bornAt; }],
    ['son kinship',c => { delete personIn(c,'karl-den-yngre').claims.legalParentIds; }],
    ['daughter kinship',c => { delete personIn(c,'berta').claims.legalParentIds; }],
    ['parent outside the court',c => { personIn(c,'karl').legalParentIds = ['hildegard']; personIn(c,'karl').claims.legalParentIds = { status: 'sourced',noteSv: 'Test.',sourceIds: ['hbm'] }; }],
    ['sourced claim without a source',c => { personIn(c,'karl').claims.identity.sourceIds = []; }],
  ]) {
    const input = loadPackage();
    mutate(input.court);
    assert.equal(validate(input).code,'invalidCourt',name);
  }
});

// Both validators must refuse what the engine refuses at start time, so the start card never offers a failing start.
const bothResults = input => [validate(input),validateHistoricalCourt(input.h,{ date: DATE,polityId: POLITY })];
const probe = mutate => { const input = loadPackage(); mutate(input.court); return bothResults(input); };
const generatedClaim = () => ({ status: 'generated',noteSv: 'Prov.',sourceIds: [] });
const relate = (court,id,key,ids) => { const person = personIn(court,id); person[key] = ids; person.claims[key] = generatedClaim(); };
const marry = (court,a,b) => { for (const [x,y] of [[a,b],[b,a]]) relate(court,x,'spouseIds',[...personIn(court,x).spouseIds,y]); };
const mechanicsOf = court => personIn(court,'karl').mechanics;
// Renames one entity and every reference to it, so a probe changes the id and nothing else.
const REFERENCES = {
  people: c => [[c,'rulerId'],...c.offices.map(o => [o,'holderId']),...c.families.map(f => [f,'headId']),...c.religions.map(r => [r,'leaderId'])],
  families: c => [...c.people,...c.cities].map(x => [x,'familyId']),
  religions: c => [...c.people,...c.families].map(x => [x,'religionId']),
  offices: () => [],cities: () => [],
};
const RENAMED = { people: 'generated-courtier-3',families: 'generated-house-3',religions: 'latin-church',offices: 'priest',cities: 'aachen' };
function rename(court,kind,from,to) {
  court[kind].find(e => e.id === from).id = to;
  for (const [row,key] of REFERENCES[kind](court)) if (row[key] === from) row[key] = to;
  for (const p of kind === 'people' ? court.people : []) for (const key of ['legalParentIds','spouseIds']) p[key] = p[key].map(id => id === from ? to : id);
}
// A court start text citing the source behind Charles's identity, which the package carries.
const withCourtContext = (c,contextSv,sourceIds = personIn(c,'karl').claims.identity.sourceIds.slice(0,1)) => {
  c.contextSv = contextSv; c.contextSourceIds = sourceIds;
};
const ACCEPTED = [
  ['the bare documented prefix',c => { personIn(c,'rotrud').originLabelSv = 'Dokumenterad person'; }],
  ['a person id that only resembles the runtime sequence',c => rename(c,'people','generated-courtier-3','person-7a')],
  ['one reciprocal spouse',c => marry(c,'generated-courtier-1','generated-courtier-2')],
  ['an absent sex',c => { delete personIn(c,'rotrud').sex; }],
  ['absent mechanics',c => { delete personIn(c,'karl').mechanics; }],
  ['a three-generation parent chain',c => { relate(c,'generated-courtier-2','legalParentIds',['generated-courtier-1']); relate(c,'generated-courtier-3','legalParentIds',['generated-courtier-2']); }],
  ['the office spymaster',c => { c.offices.find(o => o.id === 'priest').id = 'spymaster'; }],
  ...['people','families','religions','cities'].map(kind => [`a renamed ${kind} id with every allowed character`,c => rename(c,kind,RENAMED[kind],'renamed_id:1.x-y')]),
  ['a 151-character city id, whose governor office id fits 160 characters',c => rename(c,'cities','aachen','a'.repeat(151))],
  ['successionLaw merit',c => { c.successionLaw = 'merit'; }],
  ['successionLaw primogeniture',c => { c.successionLaw = 'primogeniture'; }],
  ['successionLaw elective',c => { c.successionLaw = 'elective'; }],
  ['an absent successionLaw',c => { delete c.successionLaw; }],
  ['a court start text of 600 characters citing a package source',c => withCourtContext(c,'å'.repeat(600))],
  ...FAITH_TRADITIONS.map(tradition => [`the faith tradition ${tradition}`,c => { c.religions[0].tradition = tradition; }]),
];
for (const [name,mutate] of ACCEPTED) test(`both validators accept ${name}`,() => {
  for (const result of probe(mutate)) assert.equal(result.ok,true,`${name}: ${result.code}`);
});
const REFUSED = [
  ['a generated person labelled Kung',c => { personIn(c,'generated-courtier-1').originLabelSv = 'Kung'; }],
  ['a generated person with an extended label',c => { personIn(c,'generated-courtier-1').originLabelSv = 'Genererad person, kung'; }],
  ['a documented person without the documented prefix',c => { personIn(c,'rotrud').originLabelSv = 'Prinsessa'; }],
  ['a documented person with the generated label',c => { personIn(c,'rotrud').originLabelSv = 'Genererad person'; }],
  ['a generated person named Odo without the generated suffix',c => { personIn(c,'generated-courtier-1').name = 'Odo'; }],
  ['the runtime person id person-7',c => rename(c,'people','generated-courtier-3','person-7')],
  ['a blank name',c => { personIn(c,'rotrud').name = '  '; }],
  ['sex other',c => { personIn(c,'rotrud').sex = 'other'; }],
  ['an unknown trait',c => { mechanicsOf(c).traits.push('unknown-trait'); }],
  ['an empty trait list',c => { mechanicsOf(c).traits = []; }],
  ['an inherited trait key',c => { mechanicsOf(c).traits = ['toString']; }],
  ['an unknown archetype',c => { mechanicsOf(c).archetype = 'wizard'; }],
  ['an inherited archetype key',c => { mechanicsOf(c).archetype = 'constructor'; }],
  ['a negative skill',c => { mechanicsOf(c).skills.command = -1; }],
  ['a missing skill',c => { delete mechanicsOf(c).skills.prowess; }],
  ['null mechanics',c => { personIn(c,'karl').mechanics = null; }],
  ['a two-person parent cycle',c => { relate(c,'generated-courtier-2','legalParentIds',['generated-courtier-1']); relate(c,'generated-courtier-1','legalParentIds',['generated-courtier-2']); }],
  ['a three-person parent cycle',c => { relate(c,'generated-courtier-2','legalParentIds',['generated-courtier-1']); relate(c,'generated-courtier-3','legalParentIds',['generated-courtier-2']); relate(c,'generated-courtier-1','legalParentIds',['generated-courtier-3']); }],
  ['the office steward',c => { c.offices.find(o => o.id === 'priest').id = 'steward'; }],
  ['a 152-character city id, whose governor office id exceeds 160 characters',c => rename(c,'cities','aachen','a'.repeat(152))],
  // For offices these probes prove only the office whitelist, which refuses any id outside it before its shape matters.
  ...Object.keys(RENAMED).flatMap(kind => ['with space','__proto__','constructor','prototype'].map(id => [`the ${kind} id "${id}"`,c => rename(c,kind,RENAMED[kind],id)])),
  ['successionLaw tanistry',c => { c.successionLaw = 'tanistry'; }],
  ['a null successionLaw',c => { c.successionLaw = null; }],
  ['a court start text of 601 characters',c => withCourtContext(c,'å'.repeat(601))],
  ['a blank court start text',c => withCourtContext(c,'   ')],
  ['a court start text citing an unknown source',c => withCourtContext(c,'Karl i Rom.',['no-such-source'])],
  ['a court start text citing no source',c => withCourtContext(c,'Karl i Rom.',[])],
  // Karls rike ships both fields, so each probe removes the other one.
  ['a court start text without source ids',c => { c.contextSv = 'Karl i Rom.'; delete c.contextSourceIds; }],
  ['court start source ids without a text',c => { delete c.contextSv; c.contextSourceIds = personIn(c,'karl').claims.identity.sourceIds.slice(0,1); }],
  ...[['catholic','an unlisted'],['Christian','a capitalized'],['','an empty'],[null,'a null'],[7,'a numeric'],['toString','an inherited']].map(([tradition,kind]) => [`${kind} faith tradition`,c => { c.religions[0].tradition = tradition; }]),
];
for (const [name,mutate] of REFUSED) test(`both validators refuse ${name}`,() => {
  for (const result of probe(mutate)) assert.equal(result.code,'invalidCourt',name);
});
test('both validators refuse a court staff name with parentheses',() => {
  assert.deepEqual(probe(court => { court.staffNameSv = 'Hov (x)'; }).map(r => r.code),['invalidCourt','invalidCourt']);
});
// Renames the playable polity wherever its id is a whole JSON string, keys and values alike.
const renamedPolity = to => {
  const { game,world,regions,assetManifest } = loadPackage();
  const input = JSON.parse(JSON.stringify({ game,world,regions,assetManifest }).replaceAll(JSON.stringify(POLITY),JSON.stringify(to)));
  const options = { date: DATE,polityId: to };
  return [validateHistoricalScenario(input,options),validateHistoricalCourt(input.world.historicalScenario,options)];
};
test('both validators accept a renamed playable polity id with every allowed character',() => {
  for (const result of renamedPolity('carolingian_realm:1.x')) assert.equal(result.ok,true,result.code);
});
for (const id of ['carolingian realm','__proto__']) test(`both validators refuse the playable polity id "${id}"`,() => {
  for (const result of renamedPolity(id)) assert.equal(result.code,'invalidPolity',id);
});

// Mutates the chosen playable polity record, then runs both validators.
const probePolity = mutate => { const input = loadPackage(); mutate(input.h.polities.find(p => p.id === POLITY)); return bothResults(input); };
test('both validators accept each polity kind',() => {
  for (const kind of ['state','city-state','confederation','chiefdom']) {
    for (const result of probePolity(p => { p.kind = kind; })) assert.equal(result.ok,true,`${kind}: ${result.code}`);
  }
});
test('both validators refuse an unknown polity kind',() => {
  for (const kind of ['empire',null]) {
    assert.deepEqual(probePolity(p => { p.kind = kind; }).map(r => r.code),['invalidPolities','invalidPolity'],String(kind));
  }
});
test('both validators refuse a playable non-state polity',() => {
  for (const result of probePolity(p => { p.kind = 'non-state'; })) assert.equal(result.code,'invalidPolity');
});
test('a non-playable polity of kind non-state is accepted',() => {
  const input = loadPackage(), { h } = input;
  assert.ok(!h.playablePolityIds.includes('probe-people'));
  h.polities.push({ id: 'probe-people',nameSv: 'Prov',sourceIds: [Object.keys(h.sources)[0]],boundary: 'approximate',kind: 'non-state' });
  assert.equal(validate(input).ok,true,validate(input).code);
});

// Seat-marker realms: a sourced seat and no mapped land. The court-only validator reads no settlements, so these probes skip bothResults.
const ASTURIAS = 'kingdom-of-asturias', AACHEN_POINT = [6.1053,50.7708];
const validateAs = (input,polityId) => validateHistoricalScenario(input,{ date: DATE,polityId });
const seatOf = (input,polityId = ASTURIAS) => input.h.settlements.find(s => s.id === input.h.courtSeeds[polityId].seatId);
// Turns the mapped playable Asturias into a seat-marker realm: its features lose their owner, and Oviedo,
// whose source a1-west-getty-oviedo is a Getty TGN record, becomes a marker in the feature that is now unowned.
const asSeatMarker = (input,polityId = ASTURIAS) => {
  const polity = input.h.polities.find(p => p.id === polityId);
  polity.territory = { mode: 'seat-marker' };
  polity.boundary = 'uncertain';
  for (const f of input.regions.features.filter(f => f.properties.owner === polityId)) {
    f.properties.owner = '';
    f.properties.historical.status = 'physical';
    input.world.regionOwnershipOverrides[f.properties.id] = '';
  }
  seatOf(input,polityId).placement = 'marker';
  return input;
};
// A non-playable polity with one marker settlement in the unowned Americas.
const withMapOnlyMarker = (input,polity) => {
  input.h.polities.push({ id: 'probe-site',nameSv: 'Prov',sourceIds: ['a1-west-getty-oviedo'],boundary: 'uncertain',...polity });
  input.h.settlements.push({ id: 'probe-site-seat',nameSv: 'Prov',noteSv: 'Prov.',coordinates: [-89.1667,14.8667],polityId: 'probe-site',regionId: 'physical-1199',placement: 'marker',sourceIds: ['a1-west-getty-oviedo'] });
  return input;
};
test('a seat-marker playable with a Getty seat in unowned land passes the validator',() => {
  const result = validateAs(asSeatMarker(loadPackage()),ASTURIAS);
  assert.equal(result.ok,true,result.code);
});
test('a seat-marker polity record must have an uncertain boundary',() => {
  const input = asSeatMarker(loadPackage());
  input.h.polities.find(p => p.id === ASTURIAS).boundary = 'approximate';
  assert.equal(validateAs(input,ASTURIAS).code,'invalidPolities');
});
test('a playable that owns no region still needs the seat-marker mode',() => {
  const input = asSeatMarker(loadPackage());
  delete input.h.polities.find(p => p.id === ASTURIAS).territory;
  assert.equal(validateAs(input,ASTURIAS).code,'missingMapPolity');
});
test('a marker seat needs a Getty TGN source',() => {
  const input = asSeatMarker(loadPackage()), seat = seatOf(input);
  seat.sourceIds = seat.sourceIds.filter(id => !input.h.sources[id].url?.includes('getty.edu'));
  assert.deepEqual(seat.sourceIds,['a1-west-arias-oviedo']);
  assert.equal(validateAs(input,ASTURIAS).code,'invalidSettlement');
});
test('a marker seat must lie inside its unowned region',() => {
  const input = asSeatMarker(loadPackage());
  seatOf(input).coordinates = AACHEN_POINT;
  assert.equal(validateAs(input,ASTURIAS).code,'invalidSettlement');
});
test('a marker seat in an owned region is refused',() => {
  const input = asSeatMarker(loadPackage()), seat = seatOf(input);
  seat.regionId = 'hbm-ad800-151';
  seat.coordinates = AACHEN_POINT;
  assert.equal(validateAs(input,ASTURIAS).code,'invalidSettlement');
});
test('a marker seat of a mapped polity is refused',() => {
  assert.equal(validate(withMapOnlyMarker(loadPackage(),{ kind: 'city-state' })).code,'invalidSettlement');
});
test('a marker seat of a non-state polity is refused',() => {
  assert.equal(validate(withMapOnlyMarker(loadPackage(),{ kind: 'non-state',territory: { mode: 'seat-marker' } })).code,'invalidSettlement');
});
test('a map-only seat-marker city-state passes',() => {
  const result = validate(withMapOnlyMarker(loadPackage(),{ kind: 'city-state',territory: { mode: 'seat-marker' } }));
  assert.equal(result.ok,true,result.code);
});
test('a polity record with an unknown territory mode is refused',() => {
  const input = loadPackage();
  input.h.polities.find(p => p.id === POLITY).territory = { mode: 'disc' };
  assert.equal(validate(input).code,'invalidPolities');
});
test('a seat-marker polity may not own a region feature',() => {
  const input = loadPackage();
  Object.assign(input.h.polities.find(p => p.id === ASTURIAS),{ territory: { mode: 'seat-marker' },boundary: 'uncertain' });
  assert.equal(validateAs(input,ASTURIAS).code,'invalidOwnership');
});

// Both validators over every playable polity of every shipped package: src/runtime/historicalPlayables.test.js.

test('a family start offers a non-ruling house and never the ruler as representative',() => {
  const { bundle,h,court,regions,cities } = loadPackage();
  const option = historicalStartOption(bundle,regions,cities);
  const polity = option.polities[0];
  assert.equal(polity.id,POLITY);
  const offered = polity.families.map(f => f.id);
  const ruling = personIn(court,court.rulerId).familyId;
  assert.notEqual(offered[0],ruling,'the start card preselects the first family');
  assert.ok(offered.filter(id => id !== ruling).length >= 1);
  for (const familyId of offered.filter(id => id !== ruling)) {
    const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,mode: 'family',familyId,seed: 9 });
    const view = getCharacterPresentation(state);
    assert.equal(state.identity.familyId,familyId);
    assert.equal(view.representative.id,state.families[familyId].headId);
    assert.notEqual(view.representative.id,court.rulerId);
  }
  const unnamed = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,mode: 'family',seed: 9 });
  assert.equal(unnamed.identity.familyId,offered[0]);
  assert.notEqual(getCharacterPresentation(unnamed).representative.id,court.rulerId);
  assert.equal(unnamed.offices.ruler.holderId,court.rulerId);
});

test('a prepared family start without a chosen house keeps the ruler in office and out of the player seat',() => {
  const { bundle,regions,cities,court } = loadPackage();
  const scenario = { data: bundle.data,meta: bundle.scenario,regions,cities };
  const result = prepareHistoricalCampaignStart({ request: { historicalStart: { date: DATE,polityId: POLITY,mode: 'family' } },scenario });
  assert.equal(result.ok,true,result.error);
  const state = result.data.world.characterSystem;
  assert.notEqual(state.identity.familyId,personIn(court,court.rulerId).familyId);
  assert.notEqual(getCharacterPresentation(state).representative.id,court.rulerId);
});

test('a realm start follows Charles under the title of emperor',() => {
  const { h,court } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: POLITY,seed: 9 });
  const view = getCharacterPresentation(state);
  assert.equal(state.identity.familyId,'royal-house');
  assert.equal(view.representative.id,'karl');
  assert.equal(state.offices.ruler.name,'Kejsare');
  assert.equal(state.offices.ruler.holderId,court.rulerId);
  assert.equal(state.cities.aachen.familyId,'royal-house');
  assert.equal(state.realm.successionLaw,'primogeniture');
});

// Leo III's court. Every sourced value comes from the church record of ad800-review.json.
const church = review.church;
const papalCourt = () => loadPackage().h.courtSeeds[PAPAL];
const sourcedBy = (claim,ids) => { assert.equal(claim.status,'sourced'); assert.deepEqual(claim.sourceIds,regional(ids)); for (const id of ids) assert.ok(church.sourceIds.includes(id),id); };

test('Leo III rules the Papal States from Rome as a documented pope',() => {
  const court = papalCourt(), leo = personIn(court,'leo-iii');
  assert.equal(court.polityId,PAPAL);
  assert.equal(court.seatId,church.seatSettlementId);
  assert.equal(court.rulerId,'leo-iii');
  assert.equal(court.successionLaw,'elective');
  assert.equal(church.aliveOnBookmark,true);
  assert.equal(leo.name,church.popeNameSv);
  assert.equal(leo.identityOrigin,'documented');
  assert.match(leo.originLabelSv,/^Dokumenterad person/);
  assert.equal(leo.claims.identity.noteSv,`${church.positionSv}.`);
  sourcedBy(leo.claims.identity,['ce-leo3','osborne-rome','rfa-801-coronation']);
  const ruler = court.offices.find(o => o.id === 'ruler');
  assert.equal(ruler.name,'Påve');
  assert.equal(ruler.holderId,'leo-iii');
  assert.ok(ruler.claims.identity.noteSv.includes(church.electedAsWorded));
  sourcedBy(ruler.claims.identity,['ce-leo3']);
  assert.deepEqual(court.religions.map(r => [r.id,r.name,r.leaderId]),[['latin-church','Den latinska kyrkan','leo-iii']]);
  sourcedBy(court.religions[0].claims.identity,['ce-leo3','rfa-801-coronation']);
});

test('Leo III has a generated birth value, no parents and no spouse',() => {
  const leo = personIn(papalCourt(),'leo-iii');
  assert.equal(leo.bornAt,'0750-01-01');
  assert.deepEqual(leo.claims.bornAt,{ status: 'generated',noteSv: 'Ingen källa ger födelseår. Den första januari 750 är ett spelvärde.',sourceIds: [] });
  assert.equal(leo.claims.kinship.status,'generated');
  assert.deepEqual(leo.legalParentIds,[]);
  assert.deepEqual(leo.spouseIds,[]);
  assert.equal(leo.claims.spouseIds,undefined);
});

test('Leo III keeps a generated household of his own and three generated courtiers',() => {
  const { h } = loadPackage(), court = h.courtSeeds[PAPAL];
  assert.deepEqual(court.people.map(p => p.id),['leo-iii','generated-courtier-1','generated-courtier-2','generated-courtier-3']);
  for (const person of court.people.filter(p => p.id !== 'leo-iii')) {
    assert.equal(person.identityOrigin,'generated');
    assert.equal(person.originLabelSv,'Genererad person');
    assert.ok(person.name.endsWith(' (genererad)'),person.name);
  }
  const household = court.families.find(f => f.id === 'leo-household');
  assert.equal(household.name,'Leos hushåll');
  assert.equal(household.headId,'leo-iii');
  assert.equal(household.claims.identity.status,'generated');
  assert.equal(personIn(court,'leo-iii').familyId,'leo-household');
  assert.ok(!court.families.some(f => f.id === 'royal-house'),'two courts never share a ruling family id');
  assert.notEqual(court.families[0].id,'leo-household','the start card preselects a non-ruling house');
  assert.deepEqual(court.cities.map(c => [c.id,c.familyId,c.regionId]),[['rome','leo-household','hbm-ad800-222']]);
  for (const row of [...court.people,...court.families,...court.offices,...court.religions,...court.cities])
    for (const claim of Object.values(row.claims)) for (const id of claim.sourceIds) assert.ok(Object.hasOwn(h.sources,id),`${row.id}: ${id}`);
});

test('a realm start of the Papal States follows Leo III under elective succession',() => {
  const { h } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: PAPAL,seed: 9 });
  const view = getCharacterPresentation(state);
  assert.equal(state.realm.id,PAPAL);
  assert.equal(state.realm.successionLaw,'elective');
  assert.equal(state.identity.familyId,'leo-household');
  assert.equal(view.representative.id,'leo-iii');
  assert.equal(state.offices.ruler.name,'Påve');
  assert.equal(state.offices.ruler.holderId,'leo-iii');
  assert.equal(state.religions['latin-church'].leaderId,'leo-iii');
  assert.equal(state.cities.rome.familyId,'leo-household');
  assert.equal(view.succession.law,'elective');
});

test('a family start of the Papal States follows a generated house and keeps Leo III in office',() => {
  const { h } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: PAPAL,mode: 'family',seed: 9 });
  assert.equal(state.identity.familyId,h.courtSeeds[PAPAL].families[0].id);
  assert.notEqual(getCharacterPresentation(state).representative.id,'leo-iii');
  assert.equal(state.offices.ruler.holderId,'leo-iii');
  assert.equal(state.realm.successionLaw,'elective');
});

test('the start card offers both AD 800 polities and a prepared start reaches the Papal States',() => {
  const { bundle,regions,cities } = loadPackage();
  const option = historicalStartOption(bundle,regions,cities);
  assert.deepEqual(option.polities.map(p => [p.id,p.name,p.ruler.id]),[[POLITY,'Karls rike (karolingiska riket)','karl'],[PAPAL,'Kyrkostaten','leo-iii'],
    ...DOSSIER_POLITIES.map(([id,name,ruler]) => [id,name,ruler]),['copan','Copán','yax-pasaj-chan-yopaat'],['aguateca','Aguateca','tan-te-kinich'],['uyghur-khaganate','Uiguriska khaganatet','huaixin']]);
  const scenario = { data: bundle.data,meta: bundle.scenario,regions,cities };
  const result = prepareHistoricalCampaignStart({ request: { historicalStart: { date: DATE,polityId: PAPAL,mode: 'realm' },gamePatch: { country: PAPAL } },scenario });
  assert.equal(result.ok,true,result.error);
  assert.equal(result.data.world.characterSystem.identity.polityId,PAPAL);
  assert.equal(result.data.world.characterSystem.offices.ruler.holderId,'leo-iii');
});

test('the package context names every playable polity from the package, and the coverage counts them',() => {
  const { h,bundle,world } = loadPackage();
  const names = h.playablePolityIds.map(id => h.polities.find(p => p.id === id).nameSv);
  assert.equal(h.contextSv,`Juldagen år 800. Spelbara riken: ${names.slice(0,-1).join(', ')} och ${names.at(-1)}. Du möter dokumenterade personer med genererade spelvärden och genererade hovmän.`);
  assert.match(h.contextSv,/Kyrkostaten, Tangriket, /);
  assert.equal(bundle.scenario.description,h.contextSv);
  assert.equal(world.startingTimelineText.split('\n')[0],h.contextSv);
  assert.match(h.coverageNoteSv,/^Av 225 former i källkartan har 11 godkänts som ungefärliga områden\. 13 riken är spelbara\. Copán, Aguateca och Uiguriska khaganatet visas bara med sitt säte, utan ritat område\. /);
});

test('Karls rike and Kyrkostaten carry their own start text from the reviewed shared AD 800 wording',() => {
  const { h } = loadPackage();
  assert.equal(h.courtSeeds[POLITY].contextSv,'Påven Leo III kröner Karl till kejsare i Rom på juldagen. Karl stannar där hela vintern. Karls rike har Aachen som spelsäte. Karls hustru Liutgard dog samma år. I spelet har Karls hov ingen kejsarinna.');
  assert.deepEqual(h.courtSeeds[POLITY].contextSourceIds,regional(['rfa-801-coronation','osborne-rome','einhard-28','rfa-800-itinerary']));
  assert.equal(h.courtSeeds[PAPAL].contextSv,'Påven Leo III kröner Karl till kejsare i Rom på juldagen. Kyrkostaten har Rom som spelsäte. Leo III valdes till påve i december 795.');
  assert.deepEqual(h.courtSeeds[PAPAL].contextSourceIds,regional(['rfa-801-coronation','osborne-rome','ce-leo3']));
});

test('the eight dossier polities are playable in dossier order with the ruled succession laws',() => {
  const { h } = loadPackage();
  assert.deepEqual(DOSSIER_POLITIES.map(([id]) => id),dossier.polities.filter(p => p.status === 'ready').map(p => p.polityId));
  assert.deepEqual(h.playablePolityIds.map(id => [id,h.courtSeeds[id].successionLaw ?? 'primogeniture']),
    [[POLITY,'primogeniture'],[PAPAL,'elective'],...DOSSIER_POLITIES.map(([id,,,law]) => [id,law]),...SEAT_MARKER_COURTS.map(id => [id,'elective'])]);
  for (const [id,name,ruler,,seat] of DOSSIER_POLITIES) {
    const court = h.courtSeeds[id], polity = dossierPolity(id);
    assert.equal(h.polities.find(p => p.id === id).nameSv,name,id);
    assert.equal(court.rulerId,ruler,id);
    assert.equal(court.seatId,seat,id);
    assert.equal(court.offices.find(o => o.id === 'ruler').name,polity.rulerTitleSv,id);
    assert.equal(court.contextSv,polity.contextSv,id);
    assert.deepEqual(court.contextSourceIds,polity.contextSourceIds,id);
    assert.equal(h.settlements.find(s => s.id === seat).regionId,`hbm-ad800-${polity.sourceFeatureIndexes[0]}`,id);
  }
});

test('each dossier court states what the game simplifies, in the dossier words, in its mechanics note',() => {
  const { h } = loadPackage();
  for (const [id] of DOSSIER_POLITIES) {
    const polity = dossierPolity(id), note = h.courtSeeds[id].mechanics.noteSv;
    const lines = [polity.successionNoteSv,polity.engineLimitNoteSv,polity.engineRepresentationNoteSv,...polity.engineLimits.map(limit => ENGINE_LIMIT_TEXT_SV[limit])].filter(Boolean);
    assert.ok(lines.length > 0,id);
    assert.ok(note.startsWith(h.courtSeeds[POLITY].mechanics.noteSv),id);
    for (const line of lines) assert.ok(note.includes(line),`${id}: ${line}`);
  }
});

test('Asturien carries the elective-rule sentence in its mechanics note',() => {
  assert.ok(loadPackage().h.courtSeeds['kingdom-of-asturias'].mechanics.noteSv.includes(ENGINE_LIMIT_TEXT_SV['elective-rule']));
});

test('the released packages mark every mapped polity record as a state; Egypt\'s records carry no kind',() => {
  // Charlemagne's seat-marker records carry their own kinds.
  const SEAT_MARKER_KINDS = { copan: 'city-state',aguateca: 'city-state','uyghur-khaganate': 'confederation',tikal: 'city-state',calakmul: 'city-state',palenque: 'city-state' };
  for (const id of ['charlemagne-800','john-1200','world-1500']) {
    const { polities } = readJson(`${id}/scenario.json`).data.world.historicalScenario;
    assert.ok(polities.length > 0,id);
    const kinds = id === 'charlemagne-800' ? SEAT_MARKER_KINDS : {};
    for (const p of polities) assert.equal(p.kind,kinds[p.id] ?? 'state',`${id}: ${p.id}`);
  }
  assert.deepEqual(readJson('charlemagne-800/scenario.json').data.world.historicalScenario.polities.filter(p => p.kind !== 'state').map(p => p.id),Object.keys(SEAT_MARKER_KINDS));
  for (const p of readJson('egypt-3000bc/scenario.json').data.world.historicalScenario.polities) assert.equal(Object.hasOwn(p,'kind'),false,p.id);
});

test('the generated courtiers of each dossier court have culture names and game birth years 20 to 45 years before 800',() => {
  const { h } = loadPackage();
  for (const [id] of DOSSIER_POLITIES) {
    const court = h.courtSeeds[id], generated = court.people.filter(p => p.identityOrigin === 'generated');
    assert.deepEqual(generated.map(p => p.id),['generated-courtier-1','generated-courtier-2','generated-courtier-3'],id);
    for (const person of generated) {
      assert.match(person.name,/^\S.* \(genererad\)$/,id);
      const year = Number(person.bornAt.slice(0,4));
      assert.ok(year >= 755 && year <= 780,`${id} ${person.name} ${person.bornAt}`);
    }
    assert.equal(new Set(generated.map(p => p.name)).size,3,id);
  }
  const kim = h.courtSeeds.silla.people.find(p => p.id === 'kim-eon-seung');
  for (const person of h.courtSeeds.silla.people.filter(p => p.identityOrigin === 'generated')) assert.ok(person.bornAt > kim.bornAt,person.name);
});

test('Eirene rules the Byzantine court as Kejsarinna; a family start follows a generated house',() => {
  const { h } = loadPackage(), court = h.courtSeeds['byzantine-empire'];
  assert.equal(personIn(court,'eirene-of-athens').sex,'female');
  const realm = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: 'byzantine-empire',seed: 9 });
  assert.equal(realm.offices.ruler.holderId,'eirene-of-athens');
  assert.equal(realm.offices.ruler.name,'Kejsarinna');
  assert.equal(realm.realm.successionLaw,'merit');
  const family = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: 'byzantine-empire',mode: 'family',seed: 9 });
  assert.match(family.identity.familyId,/^generated-house-/);
  assert.equal(family.identity.familyId,court.families[0].id);
  assert.notEqual(getCharacterPresentation(family).representative.id,'eirene-of-athens');
  assert.equal(family.offices.ruler.holderId,'eirene-of-athens');
  assert.equal(family.offices.ruler.name,'Kejsarinna');
});

for (const mode of ['realm','family']) test(`a Silla ${mode} start puts the twelve-year-old Aejang on the throne under his uncle Kim Eon-seung as regent`,() => {
  const { h } = loadPackage();
  const state = createHistoricalCharacterSystem({ historicalScenario: h,date: DATE,polityId: 'silla',mode,seed: 9 });
  assert.equal(state.offices.ruler.holderId,'aejang');
  assert.equal(state.offices.ruler.regentId,'kim-eon-seung');
  assert.equal(state.people['kim-eon-seung'].familyId,state.people.aejang.familyId);
});

test('every new seat cites its Getty record in the city asset and in the ODC-By notice',() => {
  const { h,assetManifest,world } = loadPackage();
  const cityAsset = assetManifest.assets.find(a => a.id === 'citiesGeojson'), getty = world.componentLicenses.find(c => c.id === 'getty-tgn');
  for (const [id,,,,seat] of DOSSIER_POLITIES) {
    const gettyIds = h.settlements.find(s => s.id === seat).sourceIds.filter(sourceId => /getty/.test(sourceId));
    assert.equal(gettyIds.length,1,id);
    assert.ok(cityAsset.sourceIds.includes(gettyIds[0]),`${id}: ${gettyIds[0]}`);
    assert.match(h.sources[gettyIds[0]].license,/ODC-By-1\.0/,id);
    assert.ok(getty.modifications.some(line => line.includes(h.sources[gettyIds[0]].url)),id);
  }
  assert.deepEqual(cityAsset.sourceIds.slice(0,2),['aachen','rome']);
});

test('the dossier sources enter the package with a review line from the dossier review',() => {
  const { h } = loadPackage();
  for (const [id] of DOSSIER_POLITIES) {
    const { review: checked } = dossierPolity(id), court = h.courtSeeds[id];
    const cited = new Set(court.contextSourceIds);
    for (const row of [...court.people,...court.families,...court.offices,...court.religions]) for (const claim of Object.values(row.claims)) claim.sourceIds.forEach(sourceId => cited.add(sourceId));
    for (const sourceId of cited) {
      assert.ok(Object.hasOwn(h.sources,sourceId),`${id}: ${sourceId}`);
      if (Object.hasOwn(dossier.sources,sourceId)) assert.equal(h.sources[sourceId].review,`Dossier review: checked by ${checked.checkedBy} on ${checked.checkedOn}.`);
    }
  }
});

test('coverage notes state what each continent withholds and cite real sources',() => {
  const { h } = loadPackage();
  const note = area => h.coverage.find(c => c.area === area).noteSv;
  assert.match(note('Africa'),/eftersom källan inte ger någon utbredning/);
  assert.match(note('Asia'),/Parhae/);
  assert.doesNotMatch(note('Asia'),/Balhae/);
  assert.deepEqual(h.coverage.map(c => c.area),['Africa','Asia','Europe','Americas','Oceania','Antarctica']);
  for (const row of h.coverage) {
    assert.ok(row.sourceIds.length > 0,row.area);
    for (const id of row.sourceIds) assert.ok(Object.hasOwn(h.sources,id),`${row.area}: ${id}`);
  }
  assert.match(note('Europe'),/Pippin puckelryggen/);
  assert.match(note('Europe'),/Avar/i);
  assert.match(note('Africa'),/Idris/);
  assert.match(note('Africa'),/Makuria/);
  assert.match(note('Asia'),/Valabhi/);
  assert.match(note('Asia'),/Tibet/);
  assert.match(note('Americas'),/Tolt/);
  assert.match(note('Americas'),/Wari/);
  assert.match(note('Oceania'),/okänd/i);
  assert.equal(h.coverage.find(c => c.area === 'Americas').status,'unresolved');
  assert.equal(h.coverage.find(c => c.area === 'Oceania').status,'unresolved');
});

test('player text keeps Swedish letters and the house style',() => {
  const { h } = loadPackage();
  const claims = rows => rows.flatMap(r => Object.values(r.claims).map(c => c.noteSv));
  const courts = Object.values(h.courtSeeds);
  assert.equal(courts.length,13);
  const texts = [h.contextSv,h.calendarNoteSv,h.coverageNoteSv,h.eraLabelSv,...h.coverage.map(c => c.noteSv),...h.polities.map(p => p.noteSv),
    ...h.settlements.map(s => s.noteSv),...courts.flatMap(court => [court.contextSv,court.mechanics.noteSv,...claims(court.people),...claims(court.offices),...claims(court.religions),...claims(court.families),
      ...court.people.map(p => p.name),...court.families.map(f => f.name),...court.offices.map(o => o.name)])].filter(Boolean);
  for (const text of texts) {
    // House style allows a dash only inside a year interval; two dossier texts write 784–806 and 796–808.
    assert.ok(!/[–—]/.test(text.replace(/\b\d{3,4}–\d{3,4}\b/g,'')),text);
    assert.ok(!/inte [^.]{1,60}, utan /i.test(text),text);
    assert.ok(!/, inte att /i.test(text),text);
    assert.ok(!/\b(manader|riksniva|fodelse|fodelsedatum|spelvarde|okand)\b/i.test(text),text);
  }
  assert.match(texts.join(' '),/[åäö]/);
});

test('the calendar note carries the annalist year',() => {
  const { h } = loadPackage();
  assert.match(h.calendarNoteSv,/801/);
  assert.match(h.calendarNoteSv,/Startdagen är vald/);
});

test('Charlemagne 1.5.0 passes both validators for each seat-marker court',() => {
  for (const polityId of SEAT_MARKER_COURTS) {
    const input = loadPackage();
    assert.deepEqual(validateHistoricalScenario(input,{ date: DATE,polityId }),{ ok: true,contentId: ID,contentVersion: '1.5.0',date: DATE,polityId });
    const bundle = structuredClone(input.bundle);
    bundle.data.game.country = polityId;
    const playable = validatePlayableScenario({ data: bundle.data,meta: bundle.scenario,regions: bundle.assets.regionsGeojson.data,cities: bundle.assets.citiesGeojson.data });
    assert.equal(playable.ok,true,`${polityId}: ${playable.code}`);
  }
});
