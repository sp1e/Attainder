# World cultures Phase 7 design, part 2: code map, changes and acceptance

Date: 12 December 2026. Status: part 2 of 2, approved by the owner on 13 December 2026. Written by Claude. Part 1 is `2026-12-12-world-cultures-phase-7-design.md` in this folder and holds the scope, the evidence, rulings R1–R7 and the owner's answers. This part maps the code on `sp1e/Attainder` `main` at `50e6ea0f`, corrects part 1 where the code disagrees, adds rulings R8–R19, and sets the tests, the release contents and the acceptance criteria. All paths are relative to the game repository.

## Corrections to part 1

The code map found six places where part 1 does not match the code. Part 1 is corrected in the same commit.

1. **Marker regions.** `f0019` and `f0100` are rows in `ad800-review.json`, not features of the built package. In `charlemagne-800/regions.geojson` all five Maya seats fall in `physical-1199`, one unowned polygon over the whole Americas (bbox -168,-54 to -35,72), and Ordu-Baliq falls in `physical-1380` (343 polygons). An unowned feature has owner `""`, not `null` (`server/historicalScenarios.js:202-205`).
2. **Summary schema.** `HISTORICAL_SUMMARY_SCHEMA` is already 5 (`server/historicalStartSummary.js:18`). This phase moves it to 6.
3. **Release history.** Phase 5 shipped Charlemagne 1.3.0 (`06ca9b8`, #42). Version 1.4.0 came from #198 (`56619cb`). No 1.4.0 fixture exists, and `scripts/write-release-patch.mjs` diffs against the current bundle, so the 1.1.0–1.3.0 patches must be regenerated.
4. **Court data.** `d2-maya-ad800.json` gives Copán and Aguateca `people: []` and `successionLaw: "none-fits"`; Copán's ruler appears only as `rulerCandidate`. The courts rest on R3 and R5 and the owner's answer 3, and the authored court cites them.
5. **Staff and offices.** General, chancellor and priest are offices held by generated courtiers. Court staff are a separate group (cook, guard captain, physician, steward, servant; `server/characters/courtStaff.js:6`), named `` `${name} (${role})` `` at `:61`, and name pools refuse parentheses (`server/characters/namePools.js:6`). R4 is split in R11 below.
6. **Mapped-land assumptions.** No marker is drawn in a realm's colour. The dissolution guard (`src/runtime/gameState.js:4553-4560`), `LANDLESS_PLAYER_TEXT` (`src/Game/AI/promptContext.js:1425-1429`) and `src/runtime/characterWorld.js:630` assume mapped land or an exile. R9 and the prompt section handle them.

## New rulings

### R8. Conquest covers owned regions only

`gameState.js:4341-4376` would accept a transfer of an unowned region, but the model never sees unowned rows (`src/Game/AI/regionVocab.js:76`), all 1 415 of them share the name "Okänd historisk kontroll", and taking `physical-1199` would paint a continent.

Ruling: a seat-marker realm gains land the way every realm does today, through a transfer of an owned region from another realm. Unowned physical land stays out of reach for every realm. When a seat-marker realm first owns a region, it renders and plays as a mapped realm; its seat stays a marker point, since the seat's own physical region never gets an owner. In the Americas no region has an owner, so the Maya cities keep no land at stake, as part 1 noted.

Cost if wrong: if the owner wants Maya expansion, a later phase adds sourced, owned regions in the Americas.

### R9. A seat-marker realm can end

The dissolution guard refuses to dissolve the player's polity unless it held territory before the event (`gameState.js:4553-4560`). A seat-marker realm holds none, so no event could end it.

Ruling: the guard counts a seat-marker realm's seat as held territory. An event that names the realm can dissolve it, under the same rules as a mapped realm. Losing the seat alone keeps the legal state (R2).

Cost if wrong: one guard branch.

### R10. Map-only markers are polity records

`validSettlements` requires every non-contested settlement to name a polity in `h.polities` (`historicalScenarios.js:141-144`).

Authored extras carry no polity record either (`authored-scenarios.mjs:172`, `:343-344`), so Copán, Aguateca and the Uyghur Khaganate need one too.

Ruling: one polity-record path outside `mapMappings` serves all six seat-marker polities, since today extra polities come only from there (`scripts/build-historical-scenarios.mjs:234`). Tikal, Palenque and Calakmul get non-playable records with kind `city-state`; the three courts get playable records with their own kind. All six carry `territory.mode: 'seat-marker'` and `boundary: 'uncertain'`, which the validator requires on every polity (`historicalScenarios.js:190-191`). Polities appended at the end keep every existing realm's colour (`:335`).

The map-only markers get `seat: false` (build `:271`), and `seatsOf` skips them (`seatRulers.js:14`). The build writes a marker property only on marker features. Only Charlemagne has marker features, so the shared `citiesFor` (build `:270-273`) leaves the Egypt, John and 1500 `cities.geojson` bytes unchanged (`world1500Scenario.test.js:207-231`).

Cost if wrong: six records and one property.

### R11. Courtier and staff names

Courtiers: the authored courts follow `PAPAL_STATES_800` (`server/seed/historical/authored-scenarios.mjs:119-132`), which passes `courtierNames`. Ruling: `Härförare i Copán (genererad)`, `Kansler i Copán (genererad)` and `Präst i Copán (genererad)`, and the same pattern for Aguateca and Ordu-Baliq. These are person names. The offices keep their game names Överbefälhavare, Kansler and Religiös företrädare (`authored-scenarios.mjs:47`, `dossier-courts.mjs:136`). Part 1's R4 now covers courtiers only; staff follow the rule below.

Staff: without a pool, `courtStaff.js:61` takes a name from the fictional Hadara list. Every court except carolingian-realm lacks a pool (`authored-scenarios.mjs:217`, `namePools.js:24-28`), and `courtStaff.test.js:47` and `:91` pin the Hadara staff names, so the fallback cannot change for courts without a pool. Ruling: a court-seed field `staffNameSv` set on the three new courts only, holding `Hovfolk i Copán`, `Hovfolk i Aguateca` and `Hovfolk i Ordu-Baliq`. `ensureStaff` (`courtStaff.js:51`) cannot see the seat today, so it reads the field from the court seed. It names staff `<staffNameSv> <n>` and appends the role as today, giving `Hovfolk i Copán 1 (Kock)`; roles are capitalised at `courtStaff.js:6`. The name has no parentheses of its own, so the pool rule holds. Staff keep their current provenance labels. Every other court keeps its staff names.

Children: `server/characters/index.js:876` already names a child `Barn <id> (<familjenamn>)` when there is no pool. No change.

Cost if wrong: the staff read impersonal until a pool arrives.

### R12. Map markers on a seat city match by city id

`server/characterProjection.js:46-52` matches `world.markers`, the map markers that get a [Familjepolitik] note, by city id or `regionId`. Units match by owner code at `:37-45` and need no change. Packages ship no markers (`gameState.js:127`); markers arrive during play. All five Maya points lie in `physical-1199`, which spans the Americas, and Ordu-Baliq lies in `physical-1380` (343 polygons). A match by region would tie any marker in the Americas to Copán.

Ruling: `state.cities` stores the placement beside id, name, regionId and familyId (`scenarioSeed.js:89`). For a city with placement `marker`, the projection matches by city id only.

Cost if wrong: one field and one branch.

### R13. The Uyghur court is playable

The steppe research marks case `uyghur-khaganate-800` "pending-independent-source-review", and its status note says no case is approved as a playable court. The source review at the top of the same file is complete, with 24 of 24 claims confirmed. The owner's answer 3 named Copán and Aguateca only.

Ruling: the Uyghur Khaganate ships as a playable court. The owner decided on 7 November 2026 that every culture becomes playable, and the review the case was waiting for has passed. Part 1 already designed the court as `confederation`.

Cost if wrong: the Uyghur court becomes a seventh seat marker, with one record changed and the playable counts in section 8 one lower.

### R14. Coverage inventory

In Codex's `server/seed/historical/coverage/inventory.json`, Copán has `startId` and `polityId` null, Tikal has `startId` null, and the Uyghur row has `polityId` null with `featureIndex` 100. `shippedStatus` (`server/historicalInventory.js:118-125`) would keep reporting all three realms as not playable.

Ruling: the phase sets the id fields on those rows and leaves every Swedish string as it is, so the hashes that `check-locale-sidecars.mjs` pins still hold. The coverage report then shows what ships.

Cost if wrong: the edited fields go back to null and the report shows the three as pending.

### R15. Succession note

`successionNoteSv` exists only on dossier polities, merged into `mechanics.noteSv` (`dossier-courts.mjs:173`; `authored-scenarios.mjs:288`). The authored `court()` hard-codes that note (`authored-scenarios.mjs:51`), and the succession panel shows only the law (`CharactersPanel.jsx:392`, `content.js:93`).

Ruling: the three courts put the succession note in `mechanics.noteSv`, which the start card (`DynastyStartCard`) and the AI prompt both show. `court()` accepts a note override.

Cost if wrong: the note moves to the succession panel in a later phase.

### R16. Sources, kinship and seat notes

- The research files use `scopedClaim`, `reuseRights`, `chronologyAsWorded` and `retrievedOn`; `validSources` wants its own fields (`historicalScenarios.js:46-50`), and `d3-getty-rights` carries the licence "Reference only…". The build maps the research fields onto the package source shape and keeps one ODC-By-1.0 record per settlement (build `:187-193`).
- A documented ruler needs `claims.kinship` (`historicalScenarios.js:123`). Copán's ruler gets the sourced mother claim `d2-800-copan-mother`. Aguateca's ruler and the Uyghur khagan get an uncertain kinship claim.
- Aguateca's seat note carries both `d2-800-aguateca-destruction` (an attack in the late eighth century, with an exact date of 800 rejected) and `d2-800-aguateca-getty-conflict` (Getty places the site in both Mexico and Guatemala).

Cost if wrong: note and claim text only.

### R17. Losing the seat

No code removes a city from `state.cities` (search of `server/characters` and `src/runtime`), and the R9 guard (`gameState.js:4256-4268`, refusal at `:4553-4560`) has no territory mode.

Ruling: the R9 guard gains a seat-loss branch. An event that takes a seat-marker realm's seat without dissolving the realm marks the seat city lost. The marker stops drawing in the realm's colour, income from the city stops, and the realm stays alive under R2.

Cost if wrong: one branch and one city flag.

### R18. Seat click

A medallion click dispatches `oh:open-characters` (`SeatRulers.jsx:60`), which opens the player's own court.

Ruling: a seat-marker click carries the polity id. It selects that realm. When the realm is the player's, it also opens the court, as the medallion does. Another realm's seat opens no court, since the game has no view of a foreign court.

Cost if wrong: one handler.

### R19. Foreign realms shift

`seedForeignRealms` takes the 8 nearest courts (`foreignRealms.js:45-50`). A new campaign of an existing court near Ordu-Baliq or in the Americas can draw a different set of foreign realms. Old saves keep their own world.

Ruling: accepted. The release notes say so.

Cost if wrong: a filter that keeps seat-marker courts out of the nearest eight.

## Code map and changes

### 1. Start validation

Today a seat-marker polity fails:

- `server/historicalScenarios.js:141-144` (`validSettlements`): only `contested` or `inside`; `inside` needs an owned region containing the point.
- `:211` (`missingMapPolity`): every playable owns a feature and has a `polityOverrides` record.
- `server/historicalPreparation.js:54-59`: each settlement needs one cities Point with matching coordinates and `owner === s.polityId`.
- `scripts/check-polity-regions.mjs:19-33` with `server/seed/historical/polity-regions.json`: every playable needs a region group.

These pass already: `validCourt` (`:110-111`, `:132-133`) once the marker settlement exists, the kind checks (`:190-191`, `:194-196`) and `validateHistoricalCourt` (`:150-169`).

Change:
- `territory.mode: 'seat-marker'` on the polity record. Absent means mapped.
- `:211` exempts a polity with that mode.
- A `marker` branch at `:141-144`: the region exists, its owner is `""`, the point lies inside it, the polity's mode is `seat-marker`, its kind is not `non-state`, and the seat's source URL matches `getty.edu/vow/TGNFullDisplay`. `historicalPreparation.js` already calls the same rule.
- `polity-regions.json`: Copán and Aguateca in `americas`, the Uyghurs in `central-asia`.

Tests first, in `server/historicalScenarios.test.js` with `probePolity` and `bothResults` (`bothResults` at `:262`; the kind tests at `:358-375` show the pattern): the marker accepted; refused without a Getty source, with kind `non-state`, outside its region, in an owned region, and on a mapped polity. The assertion at `:53-65` that `h.polities` equals `[POLITY, ...review.mapMappings]` gains the seat-marker records (R10). The assertions at `:566-571`, `:534-538` and `:60` that every Charlemagne polity has kind `state` gain the new kinds. `src/runtime/historicalPlayables.test.js` covers every shipped playable.

### 2. Authoring and build

- `scripts/build-historical-scenarios.mjs:231-232` throws `no reviewed map feature for playable polity`. It exempts seat-marker playables.
- `:234` takes extra polities from `mapMappings` only. It gains the R10 path.
- `extraSeats` (`authored-scenarios.mjs:261-268`) takes the marker settlements. Build `:270-273` (`citiesFor`) marks court seats `seat: true` with `owner: s.polityId`, and marks map-only markers under R10.
- `:187-193` requires one ODC-By Getty record per non-authored seat; the field mapping follows R16. The research files hold them: `d2-maya-ad800.json` (Copán TGN 7018167 at [-89.1667, 14.8667] and the four other cities) and `d3-steppe-collective-rule.json` (`d3-tgn-8711890`, Ordu-Baliq at [102.659, 47.431]).
- The coverage notes at `:146` ("uigurerna saknar ägare") and `:148` ("Maya och andra kulturområden får ingen gemensam härskare") are rewritten for the new realms.
- `authored-scenarios.mjs:216-248` holds the Charlemagne package: `contentVersion` at `:217`, `extraPlayables` at `:220`, `coverageNotePrefixSv` at `:223`. The three courts are written by hand here on the `PAPAL_STATES_800` pattern with explicit `kind`, `territory`, `successionLaw: 'elective'`, the succession note in `mechanics.noteSv` (R15), `contextSv`, `courtierNames` and `staffNameSv` (R11).
- The dossier path (`dossier-courts.mjs:140-144`) hard-codes `placement: 'inside'` and stays untouched. `scripts/check-locale-sidecars.mjs:1-6` pins a SHA-256 for every translated string in `ad800-courts.json` and `ad800-review.json`, so this phase edits neither file. `inventory.json` changes under R14 only.

Tests: `server/seed/historical/dossier-courts.test.js` stays green unchanged; `server/historicalScenarios.test.js` (`:534-566`) gains the court-content cases; `build-historical-scenarios.mjs --check` exits 0.

### 3. Staff names (R11)

`ensureStaff` (`courtStaff.js:51`, naming at `:61`) reads `staffNameSv` from the court seed. Test host: `src/runtime/characters/courtStaff.test.js` (`fresh()`, `msg`): a court with `staffNameSv` names its staff `Hovfolk i Copán 1 (Kock)`; a court without it keeps today's names, and the pins at `:47` and `:91` stay green.

### 4. Map rendering

Today a zero-region realm renders with no fill, no outline and no label. Its seat shows the white symbol from `Cities.jsx` and, with a court, the medallion from `SeatRulers.jsx:78, :86-99`. `seatsOf` (`src/Game/Map/seatRulers.js:7-19`) needs `seat: true` and an owner. Realm labels come from polygons (`vnext/polityLabels.js:2427`). `countryList.js:104-111` already lists every polity, so a landless realm can be picked from the list. Web and desktop share `src/Game/Map`.

Change: a seat-marker seat draws in its realm's colour with the realm's name at the point, above `cities-shapes` in `mapLayerOrder.js:59-79`. A click follows R18. Map-only markers (Tikal, Palenque, Calakmul) draw the same way without a medallion, read from the marker property in R10. A lost seat (R17) draws as a plain city.

Tests: `src/Game/Map/seatRulers.test.js` (`city()`, `CITIES` at `:8-25`), `historicalCartography.test.js`, `mapLayerOrder.test.js`.

### 5. Start card and coverage

- `src/runtime/historicalStartOptions.js:7-24`, `:36-45` build the option; `:49-54` hold the line text; `:28-32` require exact schema equality.
- `server/historicalCoverage.js:29-36` (`playableEntry`) and `:49-63` (`packageCoverage`), `server/historicalStartSummary.js:70-89` (`polityEntry`), `server/historicalCoverageReport.js:17-41` (columns), `scripts/check-start-coverage.mjs:41-54` (writes or checks `docs/coverage/start-coverage.md`).
- The start card already names Tikal, Palenque and Calakmul through `mapCoverage` (`historicalMapCoverage.js:8-15`, `historicalStartOptions.js:52`). `mapOnlyEntry` reads `ad800-courts.json`, which has no Maya rows, so the start card keeps naming them from `mapCoverage`.
- `HISTORICAL_SUMMARY_SCHEMA` is read at `server/libraryStore.js:1991, 2019` and `src/runtime/web/libraryStore.js:95`.

Change: `polityEntry` and the start option carry the territory mode. The coverage report gets a seat-marker column. The start card line counts seat-only realms. The schema goes to 6, which invalidates cached summaries through `:28-32`.

Tests: `historicalStartOptions.test.js`, `DynastyStartCard.test.js`, `historicalStartSummary.test.js`, `historicalSummaryStore.test.js`, `historicalCoverageReport.test.js`. `docs/coverage/start-coverage.md:11` and `:62` change, and `check-start-coverage.mjs` compares the file.

### 6. Play with zero regions

Works today:
- Income reads `state.cities`, which holds the seat city (`index.js:464-470`, seeded at `scenarioSeed.js:86-91`).
- `realmAlive` is `state.realm.alive`; losing land never ends a realm (`characterWorld.js:63-100`).
- Neighbours and holy war use distance from the seat (`foreignRealms.js:45-50`, `holyWar.js:31`).
- Units need an owner and a name (`nativeUnitDirector.js:175-193`); wars key on polity names (`nativeWarLedger.js:23-29`).
- `isPolityLandless` returns true (`gameState.js:3804-3819`).

Works with a gap: country stats write "no regions … held by X" (`countryStatsWorkerKernel.js:1363`, `gameplay.js:8741`), and the prompt at `gameplay.js:3238` may return NONE. The realm stays alive without population or GDP. Change: stats for a seat-marker realm read from its seat city, and the prompt line says the realm rules from its seat.

Breaks: dissolution (R9), seat loss (R17), map markers (R12), conquest of unowned land (R8). The transfer check at `gameplay.js:5970-5977` refuses a transfer when the losing side holds no region of the named area; that stays as it is.

Tests: `src/runtime/gameState.territoryBasis.test.js` (R9 and R17), `src/Game/AI/regionVocab.test.js` (unowned rows stay hidden), `countryStatsTerritory.test.js` (`basis()` at `:25`), `src/runtime/characterWorld.test.js` and `src/runtime/characters/scenarioSeed.test.js` (R12, and the placement field).

### 7. Prompt text

`LANDLESS_PLAYER_TEXT` (`promptContext.js:1425-1429`) describes an exile or a movement and is used by `buildPlayerPolityRegionsText` (`:1431-1452`, wired at `:1999`). `characterWorld.js:586-601` passes `polityNoteSv` and `mechanicsNoteSv`; `:630` says the player's polity ends only through an event that settles its mapped territory. `lookupTools.js:412-420` lists landless polities.

Change: a seat-marker branch with its own line: the realm rules from its seat, its land is unmapped, and it gains land only by taking owned regions. `:630` names the seat as the territory an ending event must settle for a seat-marker realm.

Test: `src/Game/AI/historicalPromptWiring.test.js`.

### 8. Release 1.5.0

- `charlemagne-800-1.4.0.patch.json` written from `56619cb`, with `charlemagneRelease140` in `server/fixtures/releaseFixtures.js` beside the 1.1.0–1.3.0 entries (`:35`, `:41`, `:50`).
- The 1.1.0–1.3.0 patches regenerated against the 1.5.0 bundle.
- Version 1.5.0 in `authored-scenarios.mjs:217` and `server/historicalStarts.js:13`. The build regenerates `manifest.json`.
- `released-provenance.json`: the Charlemagne entry still holds the authored-scenarios hash `2d4789c9` from before #198, and the live file hashes to `caf6306e`. `manifestFor` reuses its generator and authoredInputs (build `:306-314`), and `historicalProvenance.test.js:47-58` requires them to match. The phase refreshes the Charlemagne entry only; the Egypt, John and 1500 entries keep freezing their bytes.
- Every test that pins "1.4.0" or the playable set updated: `charlemagneOldSave` (`:50`, `:52`), `historicalProvenance` (`:69-90` pins the Getty ids and `citiesGeojson.sourceIds` in order), `historicalScenarios`, `historicalStarts` (`:454-458` pins 1.4.0, the ten seats and 10 playables), `historicalStartSummary`, `world1500Scenario`, `scenarioSeed.test.js:108` (the 10 playable ids), `src/runtime/web/libraryStore`.
- Playable counts: Charlemagne 10 → 13, all starts 17 → 20 (`historicalPlayables.test.js:24`).
- Old saves: `server/libraryStore.js:1645-1659` replaces an older installed copy on the next library read. `server/charlemagneOldSave.test.js` (`oldSaveFlow`, `:27-82`) gains a 1.4.0 case beside `:109`. The web build has its own upgrade path (`src/runtime/web/libraryStore.js:1561-1583`) and gets the same case.
- Release notes: R19's foreign-realm shift.

## Order of work

1. Validation and the territory mode (section 1), tests first.
2. Build path and the three courts (sections 2 and 3).
3. Release 1.5.0 (section 8).
4. Play with zero regions, prompt text (sections 6 and 7).
5. Map rendering, start card and coverage (sections 4 and 5).
6. Full suite, build, every `--check` script, then the browser run.

Steps 4 and 5 touch disjoint files and can run in parallel after step 3.

## Acceptance criteria

1. `validatePlayableScenario` accepts Charlemagne 1.5.0 with 13 playables and refuses each invalid seat-marker case in section 1.
2. All 20 playables start in realm and family mode (`historicalPlayables.test.js`).
3. Saves from Charlemagne 1.1.0, 1.2.0, 1.3.0 and 1.4.0 upgrade to 1.5.0, keep their own world and play a year, on desktop (`charlemagneOldSave.test.js`) and web (`src/runtime/web/libraryStore` tests).
4. Egypt, John and world-1500 keep their bytes (`server/world1500Scenario.test.js` pins).
5. Copán, Aguateca and the Uyghur Khaganate show their seat in the realm's colour with the realm's name. A click selects the realm and, for the player's realm, opens the court (R18). Tikal, Palenque and Calakmul show a marker without a court.
6. A year turn as Copán finishes. The prompt carries the seat-marker line, the stats name the seat city, and the model is offered no unowned region.
7. A transfer of an owned region to the Uyghur Khaganate makes it render and play as a mapped realm with its seat still a marker.
8. An event that names a seat-marker realm can dissolve it. An event that takes only the seat marks it lost and keeps the realm alive (R17), with a test in `gameState.territoryBasis.test.js`.
9. `docs/coverage/start-coverage.md` has the seat-marker column, the coverage report lists the three courts as playable (R14), and the start card counts seat-only realms.
10. The full serial suite, `npm run build`, `build-historical-scenarios.mjs --check`, `check-start-coverage.mjs --check`, `check-polity-regions.mjs` and `check-locale-sidecars.mjs` pass.

## Play script for the browser run

On web and desktop:

1. Start Charlemagne 1.5.0 and choose Copán in realm mode. The map shows Copán's seat in its colour with its name, and the court opens from the seat.
2. Check the court: the ruler shows `Överlevnad osäker`, the courtiers end in `(genererad)`, the staff read `Hovfolk i Copán 1 (Kock)` and onward, and the succession panel shows `Tronföljd: val`. The start card shows the succession note (R15).
3. Issue one household command, reload, and check that the command stands.
4. Play one year turn and read the chronicle for invented borders.
5. Repeat steps 1–4 for the Uyghur Khaganate in family mode.
6. Find Tikal, Palenque and Calakmul on the map: a marker each, no court.
7. Record the run in `docs/play-scripts/historical-foundation.md`.

## Left to the builder

- The exact shape of the marker drawing and label, within section 4.
- The wording of the seat-marker prompt line and the start-card line, in Swedish, within the rules above.
- The succession note and `contextSv` texts, each citing the research claims they rest on.
- The name of the event that carries the polity id in R18, and the flag name for a lost seat in R17.
