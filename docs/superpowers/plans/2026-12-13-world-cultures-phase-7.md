# World Cultures Phase 7 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A realm with a sourced seat and no sourced land becomes playable: Copán, Aguateca and the Uyghur Khaganate join Charlemagne 1.5.0 as seat-marker realms, and Tikal, Calakmul and Palenque appear as seat markers without a court.

**Architecture:** A polity record may carry `territory: { mode: 'seat-marker' }`. Its seat settlement gets placement `marker` inside an unowned physical region, and start validation exempts it from the owned-region rule. One small dependency-free module, `server/historicalTerritory.js`, answers "is this a seat-marker realm, where is its seat, does it still hold it" for the validator, the host world rules, the prompts and the map. The build appends the six seat-marker polity records after the mapped ones, so no existing realm changes colour, and Charlemagne ships as content version 1.5.0 with release patches from 1.1.0 to 1.4.0.

**Tech Stack:** Node 22 ESM, `node:test`, React with react-map-gl/MapLibre, the historical build in `scripts/build-historical-scenarios.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-12-world-cultures-phase-7-design.md` (part 1: scope, rulings R1–R7, the owner's answers) and `docs/superpowers/specs/2026-12-12-world-cultures-phase-7-design-part-2.md` (part 2: code map, rulings R8–R19, acceptance criteria). Read both before a task.

**Prerequisite:** PR sp1e/Attainder#261 (the deepened character engine) is merged, and the work branches from `main` after that merge. The court validators live in `server/characters/courtValidation.js`, the engine tests in `server/characters/*.test.js`, and 17 tests stay in `src/runtime/characters/` (among them `scenarioSeed.test.js`). Line numbers in the spec refer to `50e6ea0f`; line numbers here refer to the head of #261 and drift, so find code by the named function.

## Global Constraints

- Charlemagne `contentVersion` becomes `1.5.0`. Egypt `1.1.0`, John `1.3.0` and world-1500 `1.2.0` keep their bytes: their rows in `RELEASED_ROWS` (`server/world1500Scenario.test.js`) do not change.
- Release patches cover Charlemagne 1.1.0, 1.2.0, 1.3.0 and 1.4.0. No `charlemagne-800-1.0.0` patch is added.
- No polygon, radius or area for any new realm. `server/seed/historical/ad800-review.json` and `server/seed/historical/courts/ad800-courts.json` stay byte-identical. `coverage/inventory.json` changes only the id fields named in Task 4 (R14), and every `nameSv` stays as it is.
- Unowned land keeps the label `Okänd historisk kontroll`.
- A generated person's name ends in ` (genererad)` and the person carries `identityOrigin: 'generated'` and `originLabelSv: 'Genererad person'`.
- Player-facing text is Swedish with å, ä and ö. Code, comments, prompts to the model and docs are English.
- `territory` is absent (mapped) or exactly `{ mode: 'seat-marker' }`. Every seat-marker polity record has `boundary: 'uncertain'`.
- A Getty seat source is a source whose `url` matches `/^https:\/\/www\.getty\.edu\/vow\/TGNFullDisplay\?/`.
- The three new courts use `successionLaw: 'elective'`.
- Engine state and world fields added in this phase are written only when they carry a value (`placement` only on marker cities, `lostSeatIds` only when non-empty, `seatChanges` only when non-empty, `staffNameSv` only when set), so replay goldens and existing save bytes stay identical.
- Full suite, serial, output to a file in the plan workspace, never `/tmp`: `node --test --test-concurrency=1 "server/**/*.test.js" "src/**/*.test.js" > <workspace>/fullsuite.txt 2>&1`. One file: `node --test <path>`. Known flakes that pass alone: EPERM in `server/payloadUpdate.test.js`, `LAN sharing` with `fetch failed` in `server/network.test.js`.
- Nothing merges to `main` without the owner's yes. The repository squash-merges.

### Ids and data

| Polity id | `nameSv` | Kind | Playable | Settlement id | Settlement `nameSv` | Coordinates [lon, lat] | `regionId` | Getty source id |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `copan` | Copán | `city-state` | yes | `copan-site` | Copán | [-89.1667, 14.8667] | `physical-1199` | `tgn-copan` |
| `aguateca` | Aguateca | `city-state` | yes | `aguateca-site` | Aguateca | [-90.203, 16.399] | `physical-1199` | `tgn-aguateca` |
| `uyghur-khaganate` | Uiguriska khaganatet | `confederation` | yes | `ordu-baliq` | Ordu-Baliq | [102.659, 47.431] | `physical-1380` | `d3-tgn-8711890` |
| `tikal` | Tikal | `city-state` | no | `tikal-site` | Tikal | [-89.65, 17.3333] | `physical-1199` | `tgn-tikal` |
| `calakmul` | Calakmul | `city-state` | no | `calakmul-site` | Calakmul | [-89.8105, 18.1062] | `physical-1199` | `tgn-calakmul` |
| `palenque` | Palenque | `city-state` | no | `palenque-site` | Palenque | [-92.0167, 17.65] | `physical-1199` | `tgn-palenque` |

Record order in `h.polities`: the mapped polities as today, then `copan`, `aguateca`, `uyghur-khaganate`, `tikal`, `calakmul`, `palenque`.

| Court | Ruler id | Ruler name | `rulerOfficeName` | `rulerBornAt` (generated) | Family id, name | Courtier names | `staffNameSv` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `copan` | `yax-pasaj-chan-yopaat` | Yax Pasaj Chan Yopaat | Härskare | `0745-01-01` | `yax-pasaj-household`, Yax Pasajs hushåll | Härförare i Copán (genererad), Kansler i Copán (genererad), Präst i Copán (genererad) | Hovfolk i Copán |
| `aguateca` | `tan-te-kinich` | Tan Te’ K’inich | Härskare | `0750-01-01` | `tan-te-kinich-household`, Tan Te’ K’inichs hushåll | Härförare i Aguateca (genererad), Kansler i Aguateca (genererad), Präst i Aguateca (genererad) | Hovfolk i Aguateca |
| `uyghur-khaganate` | `huaixin` | Huaixin | Khagan | `0755-01-01` | `huaixin-household`, Huaixins hushåll | Härförare i Ordu-Baliq (genererad), Kansler i Ordu-Baliq (genererad), Präst i Ordu-Baliq (genererad) | Hovfolk i Ordu-Baliq |

Each court's religion is generated: ids `copan-court-faith`, `aguateca-court-faith`, `uyghur-court-faith`, names `Hovets religion i Copán`, `Hovets religion i Aguateca`, `Hovets religion i Ordu-Baliq`, led by the court's priest courtier, with a generated claim saying the sources of this phase name no religion for the court in 800. No faith tradition.

Ruler claims (claim ids are in the research files named below):

| Ruler | identity | survival | kinship | birth |
| --- | --- | --- | --- | --- |
| Yax Pasaj Chan Yopaat | sourced, `d2-800-copan-ruler` (calvin2012) | uncertain, `d2-800-copan-current`: reign 763–810? covers 25 and 31 December 800 | sourced, `d2-800-copan-mother`: mother Lady Chak Nik Ye Xook of Palenque, not at court | generated |
| Tan Te’ K’inich | sourced, `d2-800-aguateca-ruler` (barrois2011) | uncertain, `d2-800-aguateca-current`: 770–802 covers December 800 | uncertain, `d2-800-aguateca-household`: no sourced household | generated |
| Huaixin | sourced, `u-holder` (d3-mackerras) | sourced, `u-holder`: reign ends 808 (Mackerras) or 805, both after the bookmark; chronology uncertain | uncertain, `u-marriage`: no exact spouse link, Princess Xian’an stays out | generated |

Research files: `docs/research/world-cultures/d2-maya-ad800.json` and `docs/research/world-cultures/d3-steppe-collective-rule.json`.

## Review Focus

1. A historical event that transfers an unowned region (owner `""`, such as `physical-1199`) to any realm: the transfer is refused and the region stays unowned (R8). Test in Task 6.
2. A map marker the model places anywhere in the Americas with `regionId: 'physical-1199'`: it gets no [Familjepolitik] note from Copán's seat (R12). Test in Task 6.
3. A campaign saved after its seat was lost, then reloaded: the seat stays lost, its income stays 0 and the realm stays alive. Test in Task 6.
4. A model event whose `seatChanges` name Aachen, an unknown id or another status: the entry is dropped, nothing else changes and nothing throws. Test in Task 6.
5. A seat-marker realm that gains an owned region and loses it again: it still holds its seat, a bare dissolve stays refused, and its seat keeps drawing as a marker. Tests in Tasks 6 and 8.

---

### Task 1: Territory mode and the marker seat in start validation

**Files:**
- Create: `server/historicalTerritory.js`
- Create: `server/historicalTerritory.test.js`
- Modify: `server/historicalScenarios.js` (`validateHistoricalScenario`: the polity-record check, the owner loop, `missingMapPolity`; `validSettlements`)
- Test: `server/historicalScenarios.test.js`

**Interfaces:**
- Produces, from `server/historicalTerritory.js` (no imports, so the stats worker and the client can load it):
  - `export const SEAT_MARKER = 'seat-marker'`
  - `export const isSeatMarkerPolity = (polity) => boolean` — `polity?.territory?.mode === 'seat-marker'`
  - `export const validTerritory = (polity) => boolean` — true when `territory` is absent, or a plain object with exactly the key `mode` equal to `'seat-marker'`
  - `export const GETTY_TGN_URL` — the regex in Global Constraints
  - `export const hasGettySeatSource = (settlement, sources) => boolean` — some id in `settlement.sourceIds` has a source whose `url` matches `GETTY_TGN_URL`

- [ ] **Step 1: Write the failing unit tests in `server/historicalTerritory.test.js`**

```js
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
```

- [ ] **Step 2: Write the failing validator tests in `server/historicalScenarios.test.js`**

Add a helper beside `probePolity`. It turns the mapped playable `kingdom-of-asturias` into a seat-marker realm: its owned features lose their owner, and its seat Oviedo, whose source `a1-west-getty-oviedo` is a Getty TGN record, becomes a marker in the feature that is now unowned. Adapt the field names to what `loadPackage()` returns.

```js
const ASTURIAS = 'kingdom-of-asturias';
const validateAs = (input, polityId) => validateHistoricalScenario(input, { date: DATE, polityId });
const asSeatMarker = (input, polityId = ASTURIAS) => {
  const polity = input.h.polities.find(p => p.id === polityId);
  polity.territory = { mode: 'seat-marker' };
  polity.boundary = 'uncertain';
  for (const f of input.regions.features.filter(f => f.properties.owner === polityId)) {
    f.properties.owner = '';
    f.properties.historical.status = 'physical';
    input.world.regionOwnershipOverrides[f.properties.id] = '';
  }
  input.h.settlements.find(s => s.id === input.h.courtSeeds[polityId].seatId).placement = 'marker';
  return input;
};
// A non-playable polity with one marker settlement in the unowned Americas.
const withMapOnlyMarker = (input, polity) => {
  input.h.polities.push({ id: 'probe-site', nameSv: 'Prov', sourceIds: ['a1-west-getty-oviedo'], boundary: 'uncertain', ...polity });
  input.h.settlements.push({ id: 'probe-site-seat', nameSv: 'Prov', noteSv: 'Prov.', coordinates: [-89.1667, 14.8667], polityId: 'probe-site', regionId: 'physical-1199', placement: 'marker', sourceIds: ['a1-west-getty-oviedo'] });
  return input;
};
```

Tests. Asturias probes run `validateAs(input, ASTURIAS)`; the map-only probes run the file's `validate(input)` (line 23, which validates `POLITY`, since the start validator checks every settlement). The court-only validator does not read settlements, so these tests do not use `bothResults`.

- `a seat-marker playable with a Getty seat in unowned land passes the validator`: `validateAs(asSeatMarker(loadPackage()), ASTURIAS).ok === true` (message: the code).
- `a playable that owns no region still needs the seat-marker mode`: after `asSeatMarker`, `delete polity.territory`; code `'missingMapPolity'`.
- `a marker seat needs a Getty TGN source`: after `asSeatMarker`, set Oviedo's `sourceIds` to its non-Getty sources only (or to `['aachen']` swapped for a non-Getty id from `h.sources`); code `'invalidSettlement'`.
- `a marker seat must lie inside its unowned region`: after `asSeatMarker`, set Oviedo's coordinates to Aachen's `[6.1053, 50.7708]`; code `'invalidSettlement'`.
- `a marker seat in an owned region is refused`: after `asSeatMarker`, set Oviedo's `regionId` to `'hbm-ad800-151'` and coordinates to Aachen's; code `'invalidSettlement'`.
- `a marker seat of a mapped polity is refused`: `withMapOnlyMarker(loadPackage(), { kind: 'city-state' })` (no `territory`); `validate(...)` code `'invalidSettlement'`.
- `a marker seat of a non-state polity is refused`: `withMapOnlyMarker(loadPackage(), { kind: 'non-state', territory: { mode: 'seat-marker' } })`; code `'invalidSettlement'`.
- `a map-only seat-marker city-state passes`: `withMapOnlyMarker(loadPackage(), { kind: 'city-state', territory: { mode: 'seat-marker' } })`; `ok === true`.
- `a polity record with an unknown territory mode is refused`: carolingian-realm gets `territory: { mode: 'disc' }`; code `'invalidPolities'`.
- `a seat-marker polity may not own a region feature`: set `territory` on `kingdom-of-asturias` without clearing its features; code `'invalidOwnership'`.

- [ ] **Step 3: Run both files and see them fail**

Run: `node --test server/historicalTerritory.test.js server/historicalScenarios.test.js`
Expected: FAIL. The module does not exist, the seat-marker probe returns `missingMapPolity`, and the unknown-mode probe returns ok.

- [ ] **Step 4: Implement**

- Create `server/historicalTerritory.js` with the exports in Interfaces.
- `validateHistoricalScenario`: the polity-record check adds `validTerritory(p)` (failure `invalidPolities`). In the owner loop, a feature whose `owner` is a seat-marker polity fails with `invalidOwnership`. `missingMapPolity` exempts a playable whose record `isSeatMarkerPolity`; the `polityOverrides` record stays required.
- `validSettlements`: a `marker` branch before the `inside` return. It accepts when the polity exists, `isSeatMarkerPolity(polity)`, `polity.kind !== 'non-state'`, `region.properties.owner === ''`, the point lies inside the region, and `hasGettySeatSource(s, h.sources)`.

- [ ] **Step 5: Run the files and see them pass**

Run: `node --test server/historicalTerritory.test.js server/historicalScenarios.test.js server/historicalPreparation.test.js`
Expected: PASS. Then `node scripts/build-historical-scenarios.mjs --check` exits 0, since no package changes.

- [ ] **Step 6: Commit**

```bash
git add server/historicalTerritory.js server/historicalTerritory.test.js server/historicalScenarios.js server/historicalScenarios.test.js
git commit -m "feat(historical): accept a seat-marker realm with a Getty seat in unowned land"
```

### Task 2: Court seed fields for marker seats: staff name and placement

**Files:**
- Modify: `server/characters/courtStaff.js` (`ensureStaff`, naming line)
- Modify: `server/characters/scenarioSeed.js` (the `state.cities` loop; the name-pool copy)
- Modify: `server/characters/courtValidation.js` (`validCourt`)
- Modify: the module that validates `state.namePool` in a save (`validateNamePool` in `server/characters/namePools.js` and its caller)
- Test: `server/characters/courtStaff.test.js`, `server/characters/namePools.test.js`, `src/runtime/characters/scenarioSeed.test.js`, `server/historicalScenarios.test.js`

**Interfaces:**
- Produces:
  - Court seed field `staffNameSv?: string`: 1–40 characters, trimmed, no `(` or `)`.
  - Engine state field `state.staffNameSv?: string`, copied from the court seed by `seedScenario` only when set, and valid in a save only with `state.historicalOrigin` (same rule as `state.namePool`).
  - `state.cities[id].placement?: 'marker'`, set only when the court city's settlement (matched by `settlementId`) has placement `marker`.
  - `ensureStaff` names staff `` `${state.staffNameSv} ${ordinal} (${STAFF_ROLES[role]})` `` when `state.staffNameSv` is set, where `ordinal` is the number of staff records already in `state.courtStaff` plus one. Otherwise unchanged.

- [ ] **Step 1: Write the failing tests**

- `courtStaff.test.js`: `a court with a staff name numbers its staff under that name`. With `state = fresh()`, `state.staffNameSv = 'Hovfolk i Copán'` and `before` = the staff count, the first `ensureStaff(state, 'family-arel', 'cook').name` equals `` `Hovfolk i Copán ${before + 1} (Kock)` `` and the next physician `` `Hovfolk i Copán ${before + 2} (Läkare)` ``. The existing pins (`'Adara (Kock)'`, the `NAME_POOL` test) stay unchanged.
- `namePools.test.js` (or the file testing save validation of `namePool`): `a saved staff name needs a historical origin, no parentheses and at most 40 characters`. Valid: `'Hovfolk i Copán'` with `historicalOrigin`. Invalid: the same without `historicalOrigin`, `'Hov (x)'`, `' Hov'`, a 41-character name, `''`.
- `scenarioSeed.test.js`:
  - `a court seed's staff name reaches the character state`: seed `papal-states` from the Charlemagne package with `courtSeeds['papal-states'].staffNameSv = 'Hovfolk i Rom'`, and `state.staffNameSv === 'Hovfolk i Rom'`. Without it, `Object.hasOwn(state, 'staffNameSv') === false`.
  - `a marker seat city records its placement and an inside seat records none`: with Oviedo's settlement set to placement `marker` (the `asSeatMarker` mutation from Task 1, copied as a local helper), seeding `kingdom-of-asturias` gives `state.cities.oviedo.placement === 'marker'`; seeding `carolingian-realm` gives `Object.hasOwn(state.cities.aachen, 'placement') === false`.
- `historicalScenarios.test.js`: `both validators refuse a court staff name with parentheses`: `probe(court => { court.staffNameSv = 'Hov (x)'; })` gives `['invalidCourt', 'invalidCourt']`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test server/characters/courtStaff.test.js server/characters/namePools.test.js src/runtime/characters/scenarioSeed.test.js server/historicalScenarios.test.js`
Expected: FAIL on the new tests only.

- [ ] **Step 3: Implement** the fields in Interfaces. `validCourt` accepts `staffNameSv === undefined` or a valid staff name; use the same character rule as `validName` in `namePools.js`.

- [ ] **Step 4: Run the four files, then the whole engine**

Run: the Step 2 command, then `node --test --test-concurrency=1 "server/characters/**/*.test.js" "src/runtime/characters/**/*.test.js"`.
Expected: PASS, replay goldens unchanged.

- [ ] **Step 5: Commit**

```bash
git add server/characters/courtStaff.js server/characters/scenarioSeed.js server/characters/courtValidation.js server/characters/namePools.js server/characters/courtStaff.test.js server/characters/namePools.test.js src/runtime/characters/scenarioSeed.test.js server/historicalScenarios.test.js
git commit -m "feat(characters): court staff name and marker placement from the court seed"
```

Stage whichever save-validation file you changed in place of `namePools.js` if the caller lives elsewhere.

### Task 3: Build path for seat-marker polities

**Files:**
- Modify: `scripts/build-historical-scenarios.mjs` (`polityMappings`, `citiesFor`, `liveAuthoredInputs`, the call site of `polityMappings` in `buildPackage`)
- Modify: `server/seed/historical/authored-scenarios.mjs` (export `seatMarkerPolityRecords(contentId)`, returning `[]` until Task 4)
- Create: `server/seed/historical/seatMarkerBuild.test.js`

**Interfaces:**
- Consumes: `isSeatMarkerPolity` (Task 1).
- Produces:
  - `export function polityMappings(pkg, h, review, seatMarkerRecords = [])`. It appends the mapped polities as today, then each `seatMarkerRecords` entry not already in `h.polities`, then throws `` `${h.contentId}: no reviewed map feature for playable polity ${ids}` `` only for playables that have no mapping and are not seat-marker records.
  - `citiesFor(h)` adds `marker: true` to the properties of a settlement with placement `marker` and adds no key to any other feature. `seat` stays `true` only for court seats.
  - `liveAuthoredInputs(pkg)` appends `pkg.extraAuthoredInputs ?? []` after the dossier inputs.
  - `export function seatMarkerPolityRecords(contentId)` from `authored-scenarios.mjs`.

- [ ] **Step 1: Write the failing tests in `server/seed/historical/seatMarkerBuild.test.js`**

```js
import { citiesFor, polityMappings } from '../../../scripts/build-historical-scenarios.mjs';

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
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test server/seed/historical/seatMarkerBuild.test.js`
Expected: FAIL. `polityMappings` is not exported.

- [ ] **Step 3: Implement** the Interfaces. `buildPackage` passes `seatMarkerPolityRecords(pkg.contentId)` to `polityMappings`.

- [ ] **Step 4: Run the test and the build check**

Run: `node --test server/seed/historical/seatMarkerBuild.test.js server/world1500Scenario.test.js server/historicalProvenance.test.js` and `node scripts/build-historical-scenarios.mjs --check`
Expected: PASS and exit 0. Every package has a frozen provenance entry, so the new generator hash changes no output.

- [ ] **Step 5: Commit**

```bash
git add scripts/build-historical-scenarios.mjs server/seed/historical/authored-scenarios.mjs server/seed/historical/seatMarkerBuild.test.js
git commit -m "feat(build): append seat-marker polity records and mark marker cities"
```

### Task 4: Charlemagne 1.5.0 with the three courts and three map-only markers

**Files:**
- Create: `server/seed/historical/seat-marker-courts.mjs`
- Create: `server/seed/historical/seat-marker-courts.test.js`
- Modify: `server/seed/historical/authored-scenarios.mjs` (`court()`; the `charlemagne-800` package; `seatMarkerPolityRecords`)
- Modify: `scripts/build-historical-scenarios.mjs` (Charlemagne `PACKAGE_RECORDS` entry: `coverage` Asia and Americas rows, `extraAuthoredInputs: ['seat-marker-courts.mjs']`)
- Modify: `server/historicalStarts.js` (`HISTORICAL_BOOKMARKS` Charlemagne `contentVersion: "1.5.0"`)
- Modify: `server/seed/historical/polity-regions.json`, `server/seed/historical/coverage/inventory.json`, `server/seed/historical/released-provenance.json`
- Regenerate: `server/seed/historical/charlemagne-800/*`, `server/seed/historical/releases.json`, `src/runtime/web/generated/historical/charlemagne-800.js` (if the build or `npm run build:web` writes it), `docs/coverage/start-coverage.md`
- Create: `server/fixtures/charlemagne-800-1.4.0.patch.json`; regenerate `server/fixtures/charlemagne-800-1.1.0.patch.json`, `-1.2.0`, `-1.3.0`
- Modify: `server/fixtures/releaseFixtures.js` (and `releaseFixtures.test.js` if it lists fixtures)
- Test (pins): `server/historicalScenarios.test.js`, `server/historicalStarts.test.js`, `server/charlemagneOldSave.test.js`, `server/historicalProvenance.test.js`, `server/world1500Scenario.test.js`, `src/runtime/historicalPlayables.test.js`, `src/runtime/characters/scenarioSeed.test.js`, `src/runtime/historicalStartOptions.test.js`, `src/Game/DynastyStartCard.test.js`, `src/runtime/web/libraryStore.test.js`, and any foreign-realm pin the suite names

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces, from `seat-marker-courts.mjs`:
  - `SEAT_MARKER_SOURCES_800`: source records keyed by the research ids, in the package source shape (`title, institution, url, locator, retrievedAt, license, chronology, uncertainty, review`).
  - `SEAT_MARKER_PLAYABLES_800`: three extra playables `{ polityId, seat, successionLaw: 'elective', court }` in the order copan, aguateca, uyghur-khaganate, each `court` a `court()` spec on the `PAPAL_STATES_800` pattern with the values in Global Constraints.
  - `SEAT_MARKER_MAP_ONLY_800`: the settlements `tikal-site`, `calakmul-site`, `palenque-site`, each with its `polityId`.
  - `SEAT_MARKER_POLITIES_800`: the six polity records `{ id, nameSv, sourceIds, boundary: 'uncertain', kind, territory: { mode: 'seat-marker' }, noteSv }` in the order of the ids table.
- `court()` gains two optional spec fields: `successionNoteSv`, which makes `mechanics.noteSv` the existing sentence, a space and the note, and `staffNameSv`, copied onto the court. Without them the court is byte-identical.

Source mapping, applied by hand into `SEAT_MARKER_SOURCES_800` and checked by the test:
- d2 record: `title, institution, url, locator` as they are; `retrievedAt` ← `retrievedOn`; `license` ← `reuseRights`; `chronology` ← `chronologyAsWorded`; `uncertainty` ← `scopedClaim`; `review` ← `'Independent review recorded in docs/research/world-cultures/d2-maya-ad800.json.'`
- d3 record: `title, institution, url, locator, retrievedAt, license, uncertainty` as they are; `chronology` ← `[...chronology.asWorded, chronology.conversion].filter(Boolean).join('; ')`; `review` ← `'Independent review recorded in docs/research/world-cultures/d3-steppe-collective-rule.json, 24 of 24 claims confirmed.'`

Include each source a polity, settlement, claim or coverage row cites. At least: `tgn-copan`, `tgn-aguateca`, `tgn-tikal`, `tgn-calakmul`, `tgn-palenque`, `calvin2012`, `barrois2011`, `inomata1997`, `mcneil2013`, `d3-tgn-8711890`, `d3-mackerras`, `d3-dai-capital`, `d3-iranica-inscription`, `d3-thierry`. Each settlement carries exactly one source whose `license` starts with `ODC-By-1.0` (its Getty record), and may carry claim sources. A polity record's `sourceIds` are the sources of its research seat claim (`d2-800-<case>-seat`; Uyghur `u-form` and `u-seat`). Maya polity `noteSv` is the research case `noteSv` verbatim: `Sätet är belagt som arkeologisk plats. Markören anger ingen statsgräns.` The Uyghur polity note says no source supports the map polygon and the seat Ordu-Baliq shows as a marker without a drawn area. Aguateca's settlement note carries both R16 facts: the fortification and attack in the late eighth century with no exact date in 800 (`d2-800-aguateca-destruction`), and Getty placing the site both in Mexiko and in Guatemala (`d2-800-aguateca-getty-conflict`). The succession note of each court says the law is a game rule and the sources give no succession rule for the court in 800. The Uyghur note adds that the research rejects a regular council electing by ability. `contextSv` for each court names its ruler and seat. Write all player text in Swedish within the stop-slop rules; the builder chooses the wording.

Exact Swedish replacements:
- Charlemagne `coverageNotePrefixSv`: after `${names.length} riken är spelbara. ` insert `Copán, Aguateca och Uiguriska khaganatet visas bara med sitt säte, utan ritat område. Copáns och Aguatecas härskare visas med osäker överlevnad. Hovmännen i de tre hoven är genererade. `
- Coverage Asia row `noteSv`: `Abbasidiska kalifatet, Tang och Silla har ungefärliga former. Parhae, Nanzhao, Japan och Tibet saknar ägare eftersom källorna inte stöder deras former. Uiguriska khaganatet är spelbart med sätet Ordu-Baliq som markör, eftersom källorna inte stöder kartans form. Valabhi avvisas eftersom Virji räknar riket som utslocknat 783. Övriga former har ingen godkänd ägare.` and `sourceIds` gain `'d3-dai-capital'`.
- Coverage Americas row `noteSv`: `Inget område i Amerika har en godkänd ägare. Toltekriket avvisas eftersom INAH lägger Tulas höjdpunkt till åren 900 till 1000. Waris form är större än det publicerade maximumet. Tiwanakus form slår ihop en koloni med lokalt stilinflytande. Copán och Aguateca är spelbara, och Tikal, Calakmul och Palenque visas utan hov. Alla fem visas bara med sitt säte. Maya och andra kulturområden får ingen gemensam härskare.` and `sourceIds` gain `'tgn-copan', 'tgn-aguateca', 'tgn-tikal', 'tgn-calakmul', 'tgn-palenque'`. Status stays `unresolved`.

Data edits:
- `polity-regions.json`: append `"copan": "americas"`, `"aguateca": "americas"`, `"uyghur-khaganate": "central-asia"`.
- `inventory.json` (R14), id fields only, no row moved: `americas-north-meso/copan` gets `"startId": "charlemagne-800", "polityId": "copan"`; `americas-north-meso/tikal-mutul` gets `"startId": "charlemagne-800"` and keeps `"polityId": null`; `steppe-central-asia/uyghur-khaganate` gets `"polityId": "uyghur-khaganate"` and keeps `"featureIndex": 100`.

- [ ] **Step 1: Write the failing tests**

- `seat-marker-courts.test.js`:
  - `each seat-marker source maps its research record field by field`: load both research JSONs and assert each `SEAT_MARKER_SOURCES_800[id]` equals the mapping above applied to the research record.
  - `each seat-marker settlement sits at its Getty point in its unowned region`: for every settlement in the ids table, the coordinates equal the research seat coordinates (d2 `cases[].seat.coordinates`, d3 `u-seat` `coordinates`). The point lies inside the `regionId` feature of `charlemagne-800/regions.geojson` (`booleanPointInPolygon`), whose owner is `''`. Exactly one settlement source has a license starting `ODC-By-1.0`.
  - `the three courts carry their documented rulers, generated courtiers and staff names`: after the build, each court in the ruler and court tables has its ruler id, name, office and birth date, three courtiers with the listed names, `identityOrigin: 'generated'` and `originLabelSv: 'Genererad person'`, `staffNameSv`, `successionLaw: 'elective'`, and its ruler claims with the statuses in the claims table.
  - `Copán and Aguateca show uncertain survival, Huaixin sourced survival`.
  - `Aguateca's seat note names the late attack and both Getty countries`: `assert.match(note, /Mexiko/)`, `assert.match(note, /Guatemala/)`.
- `historicalScenarios.test.js`:
  - `contentVersion` pins become `'1.5.0'`. `PLAYABLE_IDS` gains `'copan', 'aguateca', 'uyghur-khaganate'` at the end.
  - Line 60's polity order becomes `[...new Set([POLITY, ...review.mapMappings.map(m => m.polityId)]), 'copan', 'aguateca', 'uyghur-khaganate', 'tikal', 'calakmul', 'palenque']`.
  - The all-state test keeps John and world-1500 all `state`, and for Charlemagne asserts every record is `state` except the six seat-marker records, which carry the kinds in the ids table.
  - New test `Charlemagne 1.5.0 passes both validators for each seat-marker court`: run `validateHistoricalScenario` and `validatePlayableScenario` for `copan`, `aguateca` and `uyghur-khaganate`, all `ok`.
- `src/runtime/historicalPlayables.test.js`: counts `{ 'egypt-3000bc': 1, 'charlemagne-800': 13, 'world-1500': 2, 'john-1200': 4 }`, sum 20, and the title says twenty and thirteen.
- `src/runtime/characters/scenarioSeed.test.js`:
  - The 10-id pin gains the three ids.
  - New test `the Copán court seeds a marker seat city, its staff name and elective succession`: `state.cities['copan-site'].placement === 'marker'`, `state.staffNameSv === 'Hovfolk i Copán'`, the realm's law is elective, and `state.realm.kind === 'city-state'`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test server/seed/historical/seat-marker-courts.test.js server/historicalScenarios.test.js src/runtime/historicalPlayables.test.js src/runtime/characters/scenarioSeed.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement the module and the authored changes**

Put `SEAT_MARKER_SOURCES_800` into the Charlemagne `sources`. Append `SEAT_MARKER_PLAYABLES_800` to `extraPlayables` and `SEAT_MARKER_MAP_ONLY_800` after Rome in `otherSettlements`. `seatMarkerPolityRecords('charlemagne-800')` returns `SEAT_MARKER_POLITIES_800`. Set `contentVersion: '1.5.0'`, update the coverage rows and the prefix, add `extraAuthoredInputs`, edit `polity-regions.json` and `inventory.json`, and set `HISTORICAL_BOOKMARKS` to 1.5.0.

- [ ] **Step 4: Refresh Charlemagne provenance and build**

1. Delete the `charlemagne-800` entry from `released-provenance.json`. Leave the other three entries as they are.
2. Run `node scripts/build-historical-scenarios.mjs`.
3. Copy `generator`, `sourceFiles` and `authoredInputs` from `server/seed/historical/charlemagne-800/manifest.json` into a new `charlemagne-800` entry at the same key position.
4. Run `node scripts/build-historical-scenarios.mjs` again, then `--check`. Expected: exit 0. `git diff --stat` shows no change under `egypt-3000bc/`, `john-1200/` or `world-1500/`.

- [ ] **Step 5: Write the release patches**

1. Confirm the 1.4.0 source: `git show 56619cb:server/seed/historical/charlemagne-800/scenario.json | sha256sum` gives `8e6ff6676365b65f4ceb6aef69a151c89138c82306c928d68ccf1c7eea49c6e2`. If it does not, use the `main` commit this branch started from, whose file carries that hash, and name it in the report.
2. `node scripts/write-release-patch.mjs 56619cb charlemagne-800 1.4.0`
3. `node scripts/write-release-patch.mjs 2128ee11 charlemagne-800 1.1.0`
4. `node scripts/write-release-patch.mjs 47fa170f charlemagne-800 1.2.0`
5. `node scripts/write-release-patch.mjs 079ce062 charlemagne-800 1.3.0`
6. In `releaseFixtures.js`, beside `charlemagneRelease130`:

```js
// The Charlemagne bundle as release 1.4.0 shipped it (faith traditions, border tribes and the Frankish name pool at 56619cb).
export const charlemagneRelease140 = () => releaseFromPatch('charlemagne-800-1.4.0.patch.json');
```

Expected: each script run self-verifies and exits 0. `node --test server/fixtures/releaseFixtures.test.js` passes, after adding 1.4.0 if that file lists the fixtures.

- [ ] **Step 6: Update the pins and the coverage report**

- `world1500Scenario.test.js` `RELEASED_ROWS`: the four Charlemagne rows take the new bytes and hashes from `releases.json`, and the comment says Charlemagne 1.5.0. The other rows do not change.
- `historicalProvenance.test.js`: `contentVersion` `'1.5.0'`. The `authoredInputs` file list gains `'seat-marker-courts.mjs'` at the end. The Getty id list becomes the current ten followed by `'tgn-copan', 'tgn-aguateca', 'd3-tgn-8711890', 'tgn-tikal', 'tgn-calakmul', 'tgn-palenque'`.
- `historicalStarts.test.js`: the bookmark pin `['charlemagne-800','1.5.0']`, every `'1.4.0'` that means the current version, and the ten-seat test (title included) with seats `['aachen','changan','raqqa','constantinople','gyeongju','cordoba','kairouan','oviedo','benevento','copan-site','aguateca-site','ordu-baliq','rome']` and 13 playables. Upgrade table rows end in `'1.5.0'`.
- `charlemagneOldSave.test.js`: the current version `'1.5.0'` (variable and label names included) and 13 playables.
- `historicalStartOptions.test.js` and `DynastyStartCard.test.js`: the Charlemagne coverage line becomes `'Spelbara riken i starten: 13. På kartan utan spelbart hov: Tikal, Calakmul, Palenque. Kartområden utan granskad ägare: 214.'`, and the card test's "no map-only" assertion for Charlemagne goes.
- `src/runtime/web/libraryStore.test.js` and `server/historicalStartSummary.test.js`: version pins `'1.5.0'` and 13 Charlemagne playables.
- Run `node scripts/check-start-coverage.mjs` and keep the regenerated `docs/coverage/start-coverage.md`.
- Run the full suite. Each other failure must be a pin of 1.4.0, of the ten playables, of Charlemagne bytes or of a Charlemagne foreign-realm set (R19). Update it and list each in the report with its reason. Any other failure is a defect: fix it.

- [ ] **Step 7: Run every check**

Run: the full suite, `node scripts/build-historical-scenarios.mjs --check`, `node scripts/check-start-coverage.mjs --check`, `node scripts/check-polity-regions.mjs`, `node scripts/check-locale-sidecars.mjs --check`, `npm run build`, `npm run build:web`.
Expected: 0 failing tests apart from the known flakes passing alone, and every script exits 0. `git diff --stat -- server/seed/historical/ad800-review.json server/seed/historical/courts/ad800-courts.json` is empty.

- [ ] **Step 8: Commit**

Stage by path: the files listed above, the regenerated outputs and fixtures, and each pin file you changed. Message: `feat(historical): Charlemagne 1.5.0 with Copán, Aguateca and the Uyghur Khaganate as seat-marker realms`.

### Task 5: Old saves from Charlemagne 1.4.0 and the foreign-realm shift

**Files:**
- Test: `server/charlemagneOldSave.test.js`, `server/historicalStarts.test.js`, `src/runtime/web/libraryStore.test.js`, `src/runtime/characters/scenarioSeed.test.js`
- Modify: `docs/development/CONTINUE-HERE.md` (the paragraph listing shipped versions, about line 409)

**Interfaces:**
- Consumes: `charlemagneRelease140()` (Task 4), `oldSaveFlow({ version, release, campaigns, checks })`.

- [ ] **Step 1: Write the tests**

- `charlemagneOldSave.test.js`:

```js
test('a campaign started on the shipped Charlemagne 1.4.0 loads, restores from its companion and plays a year after the 1.5.0 upgrade', () => {
  oldSaveFlow({ version: '1.4.0', release: charlemagneRelease140(), campaigns: [['carolingian-realm', 'realm'], ['tang-empire', 'family']] });
});
```

  Plus `a Tang campaign from 1.4.0 keeps its own foreign realms after the 1.5.0 upgrade`: the Tang campaign's `characterSystem.foreignRealms` ids before the upgrade equal those after it, and contain no `uyghur-khaganate`. Use the same store helpers as `oldSaveFlow`.
- `historicalStarts.test.js`: the upgrade table gains `['charlemagne-800', charlemagneRelease140(), '1.4.0', '1.5.0']`.
- `src/runtime/web/libraryStore.test.js`: `a web library read replaces an installed Charlemagne 1.4.0 with 1.5.0 and leaves its campaigns alone`, built like the test at about line 654 (`a web library read replaces an older shipped start in place…`), with the installed record seeded from `charlemagneRelease140()`.
- `scenarioSeed.test.js`: `a new Tang court counts the Uyghur Khaganate among its eight foreign realms` (R19): seeding `tang-empire` from the 1.5.0 package gives foreign realm ids containing `'uyghur-khaganate'`, with length 8.

- [ ] **Step 2: Run them**

Run: `node --test server/charlemagneOldSave.test.js server/historicalStarts.test.js src/runtime/web/libraryStore.test.js src/runtime/characters/scenarioSeed.test.js`
Expected: PASS. These tests pin behaviour Task 4 shipped. If one fails, the upgrade path has a defect: fix it in the code, not in the test.

- [ ] **Step 3: Write the release note**

In `CONTINUE-HERE.md`, change "Charlemagne 1.4.0" to 1.5.0 in the shipped-versions paragraph and add one sentence: a new campaign of a court near Ordu-Baliq or in the Americas can draw a different set of eight foreign realms, while old saves keep their own.

- [ ] **Step 4: Commit**

```bash
git add server/charlemagneOldSave.test.js server/historicalStarts.test.js src/runtime/web/libraryStore.test.js src/runtime/characters/scenarioSeed.test.js docs/development/CONTINUE-HERE.md
git commit -m "test(historical): Charlemagne 1.4.0 saves upgrade to 1.5.0 on desktop and web"
```

### Task 6: Host world rules for a seat-marker realm (R8, R9, R12, R17)

**Files:**
- Modify: `server/historicalTerritory.js`
- Modify: `src/runtime/gameState.js` (`normalizeEventImpacts`, `normalizeWorldState`, `applyPolityAndTerritoryImpacts`)
- Modify: `src/runtime/characterWorld.js` (`reconcileCharacterPolity`)
- Modify: `server/characters/index.js` (`getCharacterWorldEffects` city effects; the `state.cities` validator)
- Modify: `server/characterProjection.js` (marker match)
- Test: `server/historicalTerritory.test.js`, `src/runtime/gameState.territoryBasis.test.js`, `src/runtime/characterWorld.test.js`, and a projection test beside the existing tests of `characterProjection.js` (find them with `grep -rln characterProjection server src --include=*.test.js`)

**Interfaces:**
- Consumes: the 1.5.0 package (Task 4), `state.cities[id].placement` (Task 2).
- Produces:
  - `export const seatMarkerSeat = (world, polityId) => settlement | null`: the settlement in `world.historicalScenario.settlements` with `polityId` and placement `marker`, when that polity's record in `world.historicalScenario.polities` is a seat-marker realm. It does not read `courtSeeds`, which the runtime narrows to the player's court (`server/historicalPreparation.js:71`).
  - `export const holdsSeat = (world, polityId) => boolean`: `seatMarkerSeat` is found and its id is not in `world.lostSeatIds`.
  - Event impact `seatChanges: [{ settlementId: string, status: 'lost' }]`. `normalizeEventImpacts` adds the key only when the list is non-empty and drops any entry of another shape.
  - World field `lostSeatIds: string[]`: sorted, unique, non-empty strings. `normalizeWorldState` writes it only when non-empty.
  - Engine city field `lost: true`, set by `reconcileCharacterPolity` on a marker city whose id is in `world.lostSeatIds`, before its early return. A lost city's `taxIncome` is 0. City effects carry `placement` when the city has one.

Rules in `applyPolityAndTerritoryImpacts`:
- Held territory, before and after the event, is `holdsMappedTerritory(world, code) || holdsSeat(world, code)`. It replaces `holdsMappedTerritory` in `protectedHeldTerritory` and in both dissolution refusals; the warning texts stay.
- Seat changes apply after the transfers and before the dissolutions. An entry that is the seat of a seat-marker realm and not yet lost joins `lostSeatIds`. Any other entry is dropped with `console.warn(`[seat change] ignoring "${id}": not the unlost seat of a seat-marker realm.`)`.
- R8: in a historical world (`isHistoricalWorld`), a transfer of a region with no controller and no sovereign is refused with `console.warn(`[region transfer] refusing "${regionId}": unowned historical land stays unowned.`)`. Every owned feature of all four shipped packages has an ownership override, so "no controller" means unowned there.

- [ ] **Step 1: Write the failing tests**

Build a small historical world in `gameState.territoryBasis.test.js`:

```js
const historicalWorld = () => ({
  historicalScenario: { kind: 'historical',
    polities: [{ id: 'frankia', nameSv: 'F' }, { id: 'copan', nameSv: 'Copán', territory: { mode: 'seat-marker' } }, { id: 'uyghur-khaganate', nameSv: 'U', territory: { mode: 'seat-marker' } }],
    settlements: [{ id: 'aachen', polityId: 'frankia', placement: 'inside' }, { id: 'copan-site', polityId: 'copan', placement: 'marker' }, { id: 'ordu-baliq', polityId: 'uyghur-khaganate', placement: 'marker' }] },
  polityOverrides: { frankia: { name: 'F', status: 'active' }, copan: { name: 'Copán', status: 'active' }, 'uyghur-khaganate': { name: 'U', status: 'active' } },
  regionOwnershipOverrides: { r1: 'frankia', r2: 'frankia', 'physical-1199': '' },
});
```

Use the `polityChanges` dissolve shape the existing dissolution tests use. Tests:
- `a historical transfer of unowned land is refused and the land stays unowned`: `regionTransfers: [{ regionId: 'physical-1199', fromCode: '', toCode: 'copan' }]`, and the override is not `'copan'`.
- `an event that takes a seat-marker realm's seat marks it lost and keeps the realm alive`: `seatChanges: [{ settlementId: 'copan-site', status: 'lost' }]`, then `lostSeatIds` equals `['copan-site']` and Copán's status is `'active'`.
- `an event that dissolves a seat-marker realm and takes its seat ends it`: the status is `'dissolved'`.
- `a bare dissolve of a seat-marker realm that still holds its seat is refused`: the status stays `'active'`.
- The last two run again with Copán as the protected character polity, through the caller that passes `protectedPolityId: characterPolity`, with a character world built as `characterWorld.test.js` builds one.
- `seatChanges that name no unlost seat-marker seat are dropped`: entries `{ settlementId: 'aachen', status: 'lost' }`, `{ settlementId: 'nowhere', status: 'lost' }` and `{ settlementId: 'copan-site', status: 'taken' }`, then the world has no `lostSeatIds` key and nothing throws.
- `lost seats survive normalization and junk is dropped`: `normalizeWorldState({ lostSeatIds: ['b', 'a', 'a', '', 7] }).lostSeatIds` equals `['a', 'b']`, and `Object.hasOwn(normalizeWorldState({}), 'lostSeatIds') === false`.
- `a seat-marker realm that gains a region and loses it again still holds its seat`: transfer `r1` from frankia to `uyghur-khaganate`, then back. A bare dissolve of `uyghur-khaganate` is then refused.
- `an event without seatChanges stores impacts without the key`: `Object.hasOwn(normalizeEvents([event({})])[0].impacts, 'seatChanges') === false`.

`historicalTerritory.test.js`: `seatMarkerSeat` finds `copan-site` and returns null for `frankia`, and `holdsSeat` turns false once `lostSeatIds` holds the seat.

`characterWorld.test.js`, with a Copán realm campaign from the 1.5.0 package:
- `a lost seat stops the seat city's income and the realm stays alive`: after the event, the `copan-site` city effect has `taxIncome === 0` and `realmAlive === true`.
- `a lost seat stays lost after a save and reload`: round-trip the world through `JSON.parse(JSON.stringify(...))` and the normalizers, and both hold.
- `a Copán realm and a Uyghur family campaign each play a year with no mapped region`: use the year step `charlemagneOldSave.test.js` uses.

Projection test: `a map marker in the Americas is not tied to Copán's seat`. A world marker `{ id: 'm1', regionId: 'physical-1199', note: 'x' }` keeps note `'x'`. A marker with `id: 'copan-site'` gets the `[Familjepolitik]` line.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test server/historicalTerritory.test.js src/runtime/gameState.territoryBasis.test.js src/runtime/characterWorld.test.js <projection test file>`
Expected: FAIL on the new tests.

- [ ] **Step 3: Implement** the Interfaces and rules. The `state.cities` validator accepts `placement` absent or `'marker'` and `lost` absent or `true`. The projection matches a city with placement `marker` by id only.

- [ ] **Step 4: Run them, then the full suite**

Run: the Step 2 command, then the full suite.
Expected: PASS, replay goldens unchanged.

- [ ] **Step 5: Commit**

Stage the files above by path. Message: `feat(world): seat-marker realms hold their seat, can lose it and can end`.

### Task 7: What the model reads about a seat-marker realm

**Files:**
- Modify: `src/Game/AI/promptContext.js` (`buildPlayerPolityRegionsText`)
- Modify: `src/runtime/characterWorld.js` (the "The player's polity ends only through…" block in `buildCharacterPromptContext`)
- Modify: `src/Game/AI/countryStatsWorkerKernel.js` (`buildTargetStatsTerritorialBasisKernel`) and the copy in `src/Game/AI/gameplay.js` (the `Territory: no regions on the current map…` branch)
- Modify: `src/Game/AI/gameplaySchemas.js` (event impacts schema, beside `regionControlOps`), and the prompt text in `src/Game/AI/gameplayPrompts.js` that describes `regionControlOps`
- Test: `src/Game/AI/historicalPromptWiring.test.js`, `src/runtime/characterWorld.test.js`, `src/Game/AI/countryStatsTerritory.test.js`, `src/Game/AI/regionVocab.test.js`

**Interfaces:**
- Consumes: `seatMarkerSeat`, `holdsSeat` (Task 6), the `seatChanges` impact (Task 6).
- Produces:
  - In `promptContext.js`, when the player's polity is a seat-marker realm:

```js
export const seatMarkerPlayerText = (seat, { lost = false } = {}) => lost
  ? `This polity is a SEAT-MARKER realm that has lost its seat at ${seat}. It remains a legal state with no land. Do not invent borders or provinces for it. It gains land only by taking a region that another realm owns.`
  : `This polity is a SEAT-MARKER realm. It rules from its seat at ${seat}, and no source maps its land, so the map shows the seat as a point and draws no border. `
    + 'Do not invent borders, provinces or a territorial extent for it. It gains land only by taking a region that another realm owns. '
    + 'An event that takes the seat lists it in seatChanges, and an event that ends the realm must take its seat in the same event.';
```

  - The stats territory line for a seat-marker polity that holds its seat: `` `Territory: SEAT-MARKER realm. It holds no mapped region and rules from its seat at ${seat}. Count only that city and the people it directly rules; do not invent provinces.` ``
  - The character prompt block for a seat-marker player polity: `"The player's polity is a seat-marker realm: its seat is its territory. It ends only through an event that takes the seat (seatChanges) and dissolves the polity in the same event. A bare dissolve of that polity is refused."`, in place of the mapped sentence.
  - The impacts schema accepts `seatChanges`, an array of `{ settlementId: string, status: "lost" }`, written like `regionControlOps`. The description says it is only for the seat of a seat-marker realm.

- [ ] **Step 1: Write the failing tests**

- `historicalPromptWiring.test.js`, with a direct `import { buildPlayerPolityRegionsText } from './promptContext.js'` (`campaignPromptLanguage.test.js` imports the module the same way; the file's source-slicing harness never reaches this function):
  - `a seat-marker player reads its seat and no exile text`: `await buildPlayerPolityRegionsText({ world: copanWorld, game: { country: 'copan' }, events: [], chats: [] })` matches `/SEAT-MARKER realm/` and `/seat at Copán/` and does not match `/LANDLESS/`. `copanWorld` is the world of a Copán campaign prepared from the 1.5.0 package, or the `historicalWorld()` fixture from Task 6 copied with the Copán settlement's `nameSv: 'Copán'`.
  - `a seat-marker player who lost the seat reads that`: with `lostSeatIds: ['copan-site']`, the text matches `/has lost its seat at Copán/`.
- `characterWorld.test.js`: `the character prompt names the seat as a seat-marker realm's territory`. The Copán context contains `its seat is its territory`, and the Carolingian context still contains `it held a region before the event and holds none after it`.
- `countryStatsTerritory.test.js`: `a seat-marker realm's territory line names its seat`. The file's `basis()` builds a world from overrides only, so call `buildTargetStatsTerritorialBasisKernel({ bundle: { world: copanWorld, events: [], game: {} }, code: 'copan', scenarioCatalog: regionsOf('Borduria', 3, 'b') })` directly with the `copanWorld` above. Assert a match on `/Territory: SEAT-MARKER realm\. It holds no mapped region and rules from its seat at Copán\./` and no match on `/no regions on the current map are recorded/`.
- `regionVocab.test.js`: `F9 an unowned historical row stays out of the ownership text`: `buildRegionOwnershipText([{ id: 'physical-1199', name: 'Okänd historisk kontroll', country: '', countryCode: '' }, ...CATALOG], { 'physical-1199': '' }, { focusCodes: ['France'] })` does not match `/Okänd historisk kontroll/`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test src/Game/AI/historicalPromptWiring.test.js src/runtime/characterWorld.test.js src/Game/AI/countryStatsTerritory.test.js src/Game/AI/regionVocab.test.js`
Expected: FAIL on the new tests, except F9, which pins behaviour that already holds.

- [ ] **Step 3: Implement** the Interfaces. Change both copies of the territory line.

- [ ] **Step 4: Run them; check the gameplay copy**

Run: the Step 2 command, then `grep -n "SEAT-MARKER realm. It holds no mapped region" src/Game/AI/gameplay.js src/Game/AI/countryStatsWorkerKernel.js`.
Expected: PASS, and one hit in each file.

- [ ] **Step 5: Commit**

Stage by path. Message: `feat(ai): tell the model a seat-marker realm rules from its seat`.

### Task 8: Seat markers on the map (R18)

**Files:**
- Create: `src/Game/Map/seatMarkers.js`, `src/Game/Map/seatMarkers.test.js`, `src/Game/Map/SeatMarkers.jsx`
- Modify: `src/Game/Map/mapLayerOrder.js` (`MAP_LAYER_ORDER`), `src/Game/Map/mapLayerOrder.test.js`
- Modify: `src/Game/Map/SeatRulers.jsx` (export `useSeatCities`)
- Modify: `src/Game/Map/World.jsx` (mount beside `{historical && <SeatRulers />}`)
- Modify: `src/Game/Map/Nations.jsx` (`handleRegionClick`, before the city hit)

**Interfaces:**
- Consumes: the `marker` property on `cities.geojson` features (Task 3), `world.lostSeatIds` (Task 6), `world.polityOverrides[id].name` and `.color`.
- Produces from `seatMarkers.js`:
  - `export function seatMarkersOf({ cities, polityOverrides = {}, lostSeatIds = [], colorOf })` returns `[{ polityId, settlementId, realmName, cityName, longitude, latitude, court, color }]`: one entry per Point feature with `properties.marker === true`, an `owner`, finite coordinates and an id not in `lostSeatIds`. `court` is `properties.seat === true`, `realmName` is `polityOverrides[polityId]?.name ?? polityId` and `color` is `colorOf(polityId)`.
  - `export function seatMarkerCollection(markers)` returns a FeatureCollection with those fields as properties.
  - `export function seatMarkerClick(marker, { playerPolity })` returns `{ feature, openCourt }`. `feature` is `{ source: 'city', name: marker.cityName, population: null, capital: true, tier: 3, ownerCode: marker.polityId, hostRegionId: null, hostRegionName: null, lng: marker.longitude, lat: marker.latitude }`, and `openCourt` is `marker.court && marker.polityId === playerPolity`.
- Layer ids `seat-markers-shapes` (circle, radius 7, fill `['get','color']`, stroke `#f7f6f0` width 1.5) and `seat-markers-labels` (symbol, `text-field` `['get','realmName']`, offset below the point, text colour `['get','color']`, the dark halo `Cities.jsx` uses). Both go in `MAP_LAYER_ORDER` right after `'cities-labels'`.

- [ ] **Step 1: Write the failing tests**

`seatMarkers.test.js`, with a `city()` helper like `seatRulers.test.js` that adds `marker: true`:
- `a seat marker is a marker feature with a realm and a point, drawn in the realm's colour under its name`: for Copán (seat true) and Tikal (seat false), assert the exact output objects, with `colorOf = id => ({ copan: '#c49b53', tikal: '#ad6c5c' })[id]` and `polityOverrides` names `Copán` and `Tikal`.
- `a lost seat and a feature without the marker property are not seat markers`: Aachen has `seat: true` and no marker, and Copán is in `lostSeatIds`, so the result is `[]`.
- `a seat marker draws whatever regions its realm holds`: the same input gives the same output. `seatMarkersOf` takes no region data, so Review Focus 5 holds.
- `a click on a seat marker selects the realm and opens only the player's own court`: Copán clicked with `playerPolity: 'copan'` gives `openCourt: true` and `feature.ownerCode: 'copan'`. With `'carolingian-realm'` it gives `false`. Tikal with `playerPolity: 'tikal'` gives `false`, since there is no court.

`mapLayerOrder.test.js`: `seat markers sit above cities and below map markers`. Assert `index('seat-markers-shapes') > index('cities-labels')`, `index('seat-markers-labels') > index('seat-markers-shapes')` and `index('seat-markers-labels') < index('markers-shapes-strategic')`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test src/Game/Map/seatMarkers.test.js src/Game/Map/mapLayerOrder.test.js`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `seatMarkers.js` holds the Interfaces.
- `SeatMarkers.jsx` reads cities with `useSeatCities`. It gets `polityOverrides` and `lostSeatIds` from the world source Nations.jsx uses for `polityOverrides` (follow its state and update event). Its `colorOf` takes `getNationColors()[id]` first, then `polityOverrides[id].color`, and re-reads on `oh:colors-updated`. It renders `<Source id="seat-markers-source" type="geojson">` with the two layers.
- In `handleRegionClick`, after the unit hit and before the city hit, query `seat-markers-shapes` when the layer exists. On a hit, build the marker from the feature properties, call `onFeatureSelected(feature)`, dispatch `oh:open-characters` when `openCourt`, and return.

- [ ] **Step 4: Run the tests and the builds**

Run: `node --test src/Game/Map/seatMarkers.test.js src/Game/Map/mapLayerOrder.test.js src/Game/Map/seatRulers.test.js src/Game/Map/historicalCartography.test.js`, then `npm run build` and `npm run build:web`.
Expected: PASS and exit 0. The cartography tests need no change: the realm fill and outline code is untouched.

- [ ] **Step 5: Commit**

Stage by path. Message: `feat(map): draw seat-marker seats in the realm's colour with its name`.

### Task 9: Start card and coverage count seat-only realms

**Files:**
- Modify: `server/historicalStartSummary.js` (`HISTORICAL_SUMMARY_SCHEMA` to 6, `polityEntry`)
- Modify: `src/runtime/historicalStartOptions.js` (`historicalStartOption`, `historicalStartOptionFromSummary`, `coverageLineSv`)
- Modify: `server/historicalCoverage.js` (`playableEntry`), `server/historicalCoverageReport.js` (columns)
- Regenerate: `docs/coverage/start-coverage.md`
- Test: `server/historicalStartSummary.test.js`, `src/runtime/historicalStartOptions.test.js`, `src/Game/DynastyStartCard.test.js`, `server/historicalSummaryStore.test.js`, `server/historicalCoverageReport.test.js`, `src/runtime/web/libraryStore.test.js`, and every test the suite names with schema 5

**Interfaces:**
- Consumes: `isSeatMarkerPolity` (Task 1).
- Produces: `territoryMode: 'mapped' | 'seat-marker'` on each summary polity entry, on each start-option polity (both builders) and on each coverage playable entry. An option polity without the field counts as `'mapped'`.
- `coverageLineSv(option)`: after `Spelbara riken i starten: ${n}.` it adds `` ` Av dem har ${k} bara ett säte på kartan.` `` when `k`, the number of option polities with `territoryMode === 'seat-marker'`, is above 0.
- Coverage report: the summary table gains a column `Seat-only` after `Playable`, and the playable-polities table gains a column `Territory` after `Kind`.

- [ ] **Step 1: Write the failing tests**

- `historicalStartOptions.test.js`: the Charlemagne line becomes `'Spelbara riken i starten: 13. Av dem har 3 bara ett säte på kartan. På kartan utan spelbart hov: Tikal, Calakmul, Palenque. Kartområden utan granskad ägare: 214.'`. The John line stays. An option whose polities lack `territoryMode` gives no seat sentence. Both builders give `territoryMode: 'seat-marker'` for `copan` and `'mapped'` for `carolingian-realm`.
- `DynastyStartCard.test.js`: the Charlemagne paragraph is the new line.
- `historicalStartSummary.test.js`: `schema === 6`, plus the `territoryMode` fields.
- `historicalSummaryStore.test.js` and `src/runtime/web/libraryStore.test.js`: a stored schema-5 summary is projected again on the next read, on the pattern of the schema-1 case (about line 800 in the web test). The catalog asserts schema 6.
- `historicalCoverageReport.test.js`: the two header rows have the new columns, and the Charlemagne playable rows for `copan`, `aguateca` and `uyghur-khaganate` read `seat-marker`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test server/historicalStartSummary.test.js src/runtime/historicalStartOptions.test.js src/Game/DynastyStartCard.test.js server/historicalSummaryStore.test.js server/historicalCoverageReport.test.js src/runtime/web/libraryStore.test.js`
Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement**, then run `node scripts/check-start-coverage.mjs` and keep the regenerated report.

- [ ] **Step 4: Run them, the coverage check and the full suite**

Run: the Step 2 command, `node scripts/check-start-coverage.mjs --check`, then the full suite.
Expected: PASS and exit 0.

- [ ] **Step 5: Commit**

Stage by path. Message: `feat(coverage): count seat-only realms on the start card and in the coverage report`.

### Task 10: Verification and the browser run

**Files:**
- Modify: `docs/play-scripts/historical-foundation.md` (new section before `## Closure`)

- [ ] **Step 1: Run every check on the branch head**

Run, each to its own file in the plan workspace: the full suite, `npm run build`, `npm run build:web`, `node scripts/build-historical-scenarios.mjs --check`, `node scripts/check-start-coverage.mjs --check`, `node scripts/check-polity-regions.mjs`, `node scripts/check-locale-sidecars.mjs --check`.
Expected: 0 failing tests apart from the known flakes passing alone, and every script exits 0.

- [ ] **Step 2: Run the play script on both adapters**

Use the setup the existing play script uses: a fresh `OH_DATA_DIR` on the server (port 4167), cleared browser storage on the web adapter (port 5199), `/api/local-models/status` stubbed, and a year turn run as the section `## Real turns and replay` runs one. On each adapter:
1. Start Charlemagne 1.5.0 and choose Copán in realm mode. The map shows Copán's seat in its colour with its name, and a click on it opens the court.
2. In the court, the ruler shows `Överlevnad osäker` and the courtiers end in `(genererad)`. The staff read `Hovfolk i Copán 1 (Kock)` and onward, and the succession panel shows `Tronföljd: val`. The start card's `Källor och osäkerhet` block shows the succession note and the new coverage line.
3. Issue one household command, reload, and check that the command stands.
4. Play one year turn. The chronicle names no border for Copán.
5. Repeat steps 1–4 for the Uyghur Khaganate in family mode.
6. Find Tikal, Calakmul and Palenque on the map: a marker each, and no court opens on a click.
7. The console shows 0 errors.

- [ ] **Step 3: Record the run**

Add `## Seat-marker realms, Phase 7` before `## Closure`, in the format of `## Coverage per start`: one sentence of purpose, a table `ID | Check | Expected` with rows S-1 to S-7 from Step 2, a table `ID | Server | Web` with what each adapter showed, and a paragraph naming the commit, the date and the tools.

- [ ] **Step 4: Commit**

```bash
git add docs/play-scripts/historical-foundation.md
git commit -m "docs(play-script): record the seat-marker realm run"
```
