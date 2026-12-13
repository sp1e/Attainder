# World cultures Phase 7 design, part 1: realms with a seat and no mapped land

Date: 12 December 2026. Status: part 1 of 2, approved by the owner on 13 December 2026. Written by Claude after the owner lifted the pause on 12 December, revised the same day after a builder check and after the owner's answers. Part 1 holds the scope, the evidence and the rulings. Part 2 (`2026-12-12-world-cultures-phase-7-design-part-2.md`) holds the code map on `main`, the changes, the tests and the acceptance criteria, and corrects six points below; the corrections are applied here.

Parent design: `docs/superpowers/specs/2026-11-07-world-cultures-design.md` in `sp1e/Attainder`, phase table rows 5 and 6. The implementation plan is `docs/superpowers/plans/2026-12-13-world-cultures-phase-7.md`.

Every choice marked "Ruling" is Claude's call under the owner's standing mandate. Each ruling names its cost if wrong. The owner answered the three open questions on 12 December 2026 with "ja till alla 3" (yes to all three). The answers stand at the end of this file, and the rulings below follow them.

## Why this phase

The owner decided on 7 November 2026 that every culture of the world from 3300 BC to AD 1530 must become playable. Phases 1 to 6 are merged (PRs #22, #27, #30, #34, #42 and #46). The game ships four starts with 17 playable polities: Egypt 1, Charlemagne 1.4.0 10, John 1.3.0 4 and world-1500 1.2.0 2 (`docs/coverage/start-coverage.md` on `main` at `50e6ea0f`).

Every `ready` court in Codex's three dossiers is playable. The remaining dossier courts are blocked by research:

| Dossier | Polity | Blocker recorded by Codex |
| --- | --- | --- |
| `ad1200-courts.json` | `western-xia` | The historical link between Xingqing and modern Yinchuan is unverified, so the seat has no source. |
| `ad1200-courts.json` | `chimu` | No source names a ruler alive on 1200-12-31, and no attested name pool exists for a generated ruler. |

The parent design promised Maya city-states and a steppe confederation in Phase 5. Codex's research on both merged on 7 November (commits `671d1b1e` and `6bc41eb1`), before Phase 5 (PR #42). Phase 5 read it, shipped the `polity.kind` field and the `elective` law, and kept the first playable city-state or confederation out of scope because the research offered no representation the engine accepts. The three notes:

- `docs/research/world-cultures/d2-maya-ad800.md` covers Tikal, Calakmul, Copán, Palenque and Aguateca at AD 800. The independent review assessed 40 claims: 28 confirmed, 2 corrected and 10 uncertain.
- `docs/research/world-cultures/d2-maya-ad1500.md` covers five Yucatán polities at AD 1500. Codex marks all five as blocked for a playable court. The note states that Acalan is not asserted to be a Mayapán daughter-state.
- `docs/research/world-cultures/d3-steppe-collective-rule.md` covers the Uyghur Khaganate at AD 800, the Icelandic Commonwealth at AD 1200 and Caesar's Germani. The note reports that all 24 claims passed independent source review.

The research leaves two blockers for the AD 800 cases.

1. **No territory.** The Maya research found no reusable, sourced polygon or radius for any of the five cities. It proposes `seat-markers-only`, a site marker with no territorial fill, and marks the proposal `editorial-proposal-requires-engine-review`. The AD 800 map review says the Uyghur polygon in Historical Basemaps measures about 3.7 million square kilometres and reaches longitude 137, with no source for that reach.
2. **No court seed.** Codex withheld every Maya court: all five records carry `seedReadiness: "withheld"`, `rulerAtBookmark: null`, `people: []` and `notDropInCourtSeed: true`, with the reason "Levande härskare och hov den 31 december 800 kräver ytterligare belägg". The steppe file also sets `notDropInCourtSeed: true`, because it holds no release-ready court dossier. The same research states that Claude owns any implementation and playable-court decision.

The game cannot use either case today. On `main` at `50e6ea0f`, `server/historicalScenarios.js:211` requires every playable polity to own at least one region feature, `:141-144` requires each settlement's placement to be `inside` a region its polity owns, and `:111` requires the court's seat to be one of the polity's settlements. The runtime already keeps a legal state with no land (`src/runtime/characterWorld.js`, the comment above `reconcileCharacterPolity`). Only the start validation demands land.

Phase 7 lets a sourced realm with a sourced seat be playable when no source gives it land. The first candidates are two Maya city-states and the Uyghur Khaganate in the Charlemagne start.

## Binding requirements

1. Every culture inside 3300 BC to AD 1530 must become playable (owner, 7 November 2026).
2. Codex's research rules hold. A polity, a seat and a documented person each need a source. A generated person ends in ` (genererad)` and carries the label `Genererad person`. A generated ruler may stand only where no source names the ruler on the bookmark date (`CODEX-RESEARCH-BRIEF.md` section 4.3).
3. The game never draws territory that no source supports. Unreviewed land stays `Okänd historisk kontroll`.
4. Existing campaigns keep loading. Egypt, John and world-1500 keep their released bytes. Charlemagne gets a new content version and a release patch from each version that earlier phases patched (1.1.0 to 1.4.0). No `charlemagne-800-1.0.0` patch exists on `main`, and this phase adds none.
5. Nothing merges to `main` without the owner's yes (12 December 2026).

## Goals

1. **A seat-marker realm.** A playable polity may declare that it has no mapped land. The map shows its seat as a marker with the realm's name and colour and no fill. The validator accepts such a polity when it has a sourced seat, a court and a ruler, and it still refuses it for every other polity.
2. **Two Maya city-states at AD 800.** Copán and Aguateca become playable in Charlemagne 1.5.0, with polity kind `city-state`. The owner approved their rulers (answer 3).
3. **The Uyghur Khaganate at AD 800.** It becomes playable in Charlemagne 1.5.0 with its seat at Ordu-Baliq and Huaixin qaghan as its documented ruler.
4. **Tikal, Palenque and Calakmul on the map without a court.** All three appear as seat markers with no playable court until the research resolves their rulers.
5. **Coverage counts the new form.** `docs/coverage/start-coverage.md` gets a column for seat-marker realms, and the start card's coverage line counts them.

## Non-goals

- **Rule without a sole ruler.** The Icelandic Commonwealth needs councils and an elected legal office. The engine keeps one ruler office per court. A later phase takes it up.
- **Maya at AD 1500.** Codex blocked all five cases.
- **Western Xia and Chimú.** They wait for the research blockers above.
- **Polygons for the new realms.** This phase draws no territory, invents no radius and changes no review row in `ad800-review.json`.
- **Rules that differ per polity kind.** Phase 5 ruled that a city-state plays as a state until its research says what differs. The Maya research describes alliances and overlordship between cities. Rules for that relation belong to a later phase.

## Rulings

### R1. The representation: a seat marker with no drawn area

Ruling: a seat-marker realm owns no region feature. Its seat settlement gets a new placement, `marker`, beside the existing `inside` and `contested`. The validator exempts the polity from the owned-region check when `territory.mode` is `seat-marker`, its kind is not `non-state`, and its seat has a Getty TGN source. The settlement still needs `nameSv`, `noteSv` and at least one source.

This ruling departs from brief section 4.4.2, which says "The seat must lie inside the polity's accepted polygon". Codex's `seat-markers-only` proposal asks for an engine review before use, and this phase is that review. A drawn disc around the seat would be territory without a source, which breaks requirement 3, and the evidence supplies no radius.

Cost if wrong: if the owner wants areas, a later phase adds a sourced area per realm. The marker stays valid for realms that never get one.

### R2. What a landless realm does in a year turn

Ruling: the realm keeps its court, treasury, offices, diplomacy and succession. The model sees in the prompt that the realm has a seat and no mapped land, so it does not invent borders. The model can make the realm lose its seat, and the realm then keeps its legal state, as the runtime already does for a realm that loses its land. The owner ruled that a seat-marker realm may gain land in play (answer 2). Part 2 builds a conquest path: when play gives the realm its first owned region, the realm renders and plays as a mapped realm, and its seat stays a marker point (part 2, R8). Land gained in play is campaign history and makes no historical claim, as for every other realm that conquers in play. Unowned land stays out of reach for every realm, and every region in the Americas starts unowned.

Part 2 maps how income, levies, war goals and conquest read a realm with no regions on current `main`. Each gets a fix or a defined fallback there.

Cost if wrong: a landless realm plays thinner than a state with land. Part 2 measures this in a test campaign before the release.

### R3. Rulers with a reign interval that contains the bookmark

Section 4.3 point 2 of the research brief covers a ruler known to have lived "around" the bookmark: mark survival `uncertain` and explain. The research accepts a ruler only from a supported reign interval that contains the bookmark. The game already shows `Överlevnad osäker` from `claims.survival` (`src/Game/Characters/CharactersPanel.jsx:118` and `:142`).

| City | Ruler in Codex's research | Ruling |
| --- | --- | --- |
| Copán | Yax Pasaj Chan Yopaat, interval 763–810?, a later mention discussed | Documented, survival uncertain. Playable. |
| Aguateca | Tan Te' K'inich, published interval 770–802 | Documented, survival uncertain. Playable. |
| Tikal | Nuun ’Ujol K’inich, listed around 800 with a question mark (claim `d2-800-tikal-name`), no interval | Seat marker without a court. The listing fails the research's interval rule. |
| Palenque | Wak Kimi Janaahb' Pakal, accession 799 reported, sovereign rank disputed | Seat marker without a court. The source may name a lord of lower rank. |
| Calakmul | Competing Bolon K'awiil chronologies, no ruler selected | Seat marker without a court. Sources name candidates, so a generated ruler would stand where a real one may exist. |

Ruling for Copán and Aguateca: seat each ruler as documented with survival `uncertain`. This overrides Codex's `seedReadiness: "withheld"`. The owner approved the override for these two courts on 12 December 2026 (answer 3). The Maya research is dated 0800-12-31 and the start is 0800-12-25. Both reign intervals cover both dates, and each survival note says so.

Huaixin qaghan of the Uyghurs is documented. Both reported reign endings, 805 and 808, fall after the bookmark, so his survival is sourced and his chronology stays marked uncertain. His birth date is unknown and becomes a generated game value, as Leo III's did in Phase 1. Princess Xian'an stays out of the court, since the research finds no exact spouse link to Huaixin (`exactNamedHuaixinSpouseEdge: null`).

Cost if wrong: if Codex's later dossier contradicts a ruler, a rebuild turns that city back into a seat marker.

### R4. Generated courtiers and staff without an attested name pool

The research brief requires a generated person to take a name from an attested name pool for the culture. No Classic Maya or Old Turkic pool exists. The Maya research states that the candidate ruler names do not form a pool of ordinary names. Codex blocked Chimú for the same gap.

Phase 3 let Claude choose culture-appropriate names for generated courtiers. Here the only attested Maya names are royal names, so a courtier named from them could be confused with a real person. Court staff need the same rule: without a pool, `server/characters/courtStaff.js:61` names staff from the fictional Hadara list.

Ruling: until Codex publishes a pool, the generated courtiers of these courts carry their office and the court's name in Swedish with the generated suffix, for example `Kansler i Copán (genererad)`. The offices are the engine's own: general, chancellor and priest. Court staff (cook, guard captain and the rest) get a court-scoped name under part 2, R11. Children born at these courts follow the existing rule for courts without a pool. When a pool arrives, a rebuild replaces the office names.

Cost if wrong: the courts read less personal. If the owner prefers invented names, part 2 can adopt the Phase 3 pattern.

### R5. Succession

Codex proposes the mapping `none-fits` for all five Maya cities and records no rule for 800. The Uyghur research documents a reign beginning in 795, finds no rule that fits the engine, and rejects "ett regelbundet råd som väljer efter förmåga".

Ruling: these courts use `elective`. Phase 5 moved the Papal States off `merit` because a court with no births died out between 813 and 838. Each of these courts starts with one documented person and generated courtiers, so `merit` would end it the same way. Under `elective`, `electOutsider` crowns a generated person when no candidate remains. Each court carries a Swedish `successionNoteSv` saying that the law is a game rule, that the sources give no succession rule for the date, and, for the Uyghurs, that the research rejects a regular council electing by ability.

Cost if wrong: a later law replaces `elective` for these courts in one rebuild.

### R6. Polity kinds

Ruling: Copán and Aguateca get kind `city-state`. The Uyghur Khaganate gets kind `confederation`, which the game labels `förbund`. The steppe research classifies the case as "Steppe confederation / imperial centre", defines it as a layered imperial and tribal organization, and its note calls it "Ett hierarkiskt förbund". The kind changes only the label, since Phase 5 gave kinds no rules.

Cost if wrong: one field per court and one rebuild.

### R7. Release

Ruling: Charlemagne goes to content version 1.5.0 with the new courts and the map-only markers. Release patches in `server/fixtures/` cover Charlemagne 1.1.0 to 1.4.0. Fixtures exist for 1.1.0 to 1.3.0, and part 2 adds one for 1.4.0. Egypt, John and world-1500 keep their bytes.

Cost if wrong: none beyond the usual release work.

## Builder calls

A builder check on 12 December raised these points. They do not change what gets built, so Claude settled them.

- `territory.mode` lives on the polity record.
- The validator refuses a settlement with no region. A marker settlement points at the unowned package feature it sits in (`physical-1199` for the Maya seats, `physical-1380` for Ordu-Baliq), whose owner is `""` (part 2, correction 1).
- The Getty test checks that the source URL matches `getty.edu/vow/TGNFullDisplay`.
- Neither research file sources a religion for 800. Each court gets a generated religion record with a Swedish note, and request 6 below asks Codex for one. A faith tradition stays optional: `validTradition` accepts a religion without one, and `applyFaithTraditions` skips courts with no entry.
- A realm that loses its seat keeps its legal state (R2).
- The Maya courts join the `americas` group and the Uyghurs `central-asia`. The coverage summary schema goes from version 5 to 6. Each court gets its own `contextSv`.

## Research requests to Codex

Part 1 needs nothing new to proceed. Several rulings above would get stronger with:

1. An attested name pool of ordinary names for the Classic Maya lowlands around AD 800, and one for the Uyghurs around AD 800 (brief section 8.3).
2. A release-ready court dossier for Copán, Aguateca and the Uyghur Khaganate at AD 800, so the courts no longer rest on R3.
3. A supported reign interval for Tikal that contains 800, a ruling on Palenque's sovereign rank in 799, and a ruling on the Calakmul ruler at the bookmark.
4. Court dossiers for the Ming and the Ottomans at AD 1500. The parent design listed both, and the AD 1500 dossier holds neither.
5. A new attempt at the Xingqing–Yinchuan link for Western Xia.
6. A sourced religion for each AD 800 court in this phase.

## Part 2 covers

- A code map on current `main` (`50e6ea0f` or later).
- The schema for `territory.mode`, the `marker` placement and the validator exemption, with tests first.
- Map rendering of a seat marker on the web and desktop adapters, the start card and the coverage report.
- How income, levies, war and the year turn read a realm with no regions, with a measured test campaign.
- The conquest path from answer 2, including how a realm takes unowned land.
- The prompt text that tells the model about a landless realm.
- The new courts, the map-only markers and the Charlemagne 1.5.0 release patches.
- Acceptance criteria and the play script for a browser run.

## The owner's answers

The owner answered on 12 December 2026: "ja till alla 3" (yes to all three).

1. **Playable with a seat alone.** Yes. A seat-marker realm counts as playable for the goal of every culture playable, and the coverage report counts it.
2. **Land for a landless realm.** Yes. A seat-marker realm may gain land in play. Part 2 builds the conquest path (R2).
3. **Rulers Codex withheld.** Yes. Yax Pasaj Chan Yopaat at Copán and Tan Te' K'inich at Aguateca stand as documented rulers with uncertain survival (R3). Tikal stays a seat marker.
