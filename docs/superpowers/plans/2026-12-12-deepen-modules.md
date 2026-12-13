# Deepen seven modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn seven shallow or duplicated areas into deep modules, with no change to what the game does.

**Architecture:** Behaviour-preserving refactors on three branches with disjoint files. Track A (`refactor/deepen-character-engine`) deepens the character engine in `server/characters/` in five sequential tasks. Track B (`refactor/library-policy`) gives the two library stores one policy. Track C (`refactor/court-year-answer-check`) moves the court-year answer check out of `gameplay.js`.

**Tech Stack:** Node 22 ESM, `node:test`, React/Vite, Electron. No new dependencies.

**Spec:** The architecture review of 12 December 2026 (main `50e6ea0f`). The owner asked to implement all seven candidates ("implementera ALLT"). Each task below carries its candidate's evidence, so no other file is needed. Interfaces are the implementer's design within each task's rulings; the task reviewer judges depth.

## Global Constraints

- **No change in behaviour.** Game text, presentation shapes, events, save format (`schemaVersion`, `rulesVersion`, `contentVersion`), saved RNG streams and the order of random draws stay identical. Existing saves load and present the same. Released content packages keep their bytes.
- **Full suite green** before each commit that ends a task: `node --test --test-concurrency=1 "server/**/*.test.js" "src/**/*.test.js"`. Known flake: the Windows `EPERM` in `server/payloadUpdate.test.js`, which passes alone. Also `npm run build` exits 0.
- **Engine purity.** `server/characters/` stays pure ESM with no I/O, no browser globals and no imports from `src/` (CONTRACT.md). Nothing in `server/` imports from `src/`: the desktop package ships `server/**` and `dist/**` only (`package.json` `build.files`).
- **Tests at the new interface.** Write the new interface's tests first and watch them fail. Delete an old test only when a test at the new interface covers the same behaviour. Never weaken an assertion to make a test pass.
- **Contract.** Update `src/runtime/characters/CONTRACT.md` (or its new home after Task A5) wherever the engine's interface or module ownership changes.
- **Style.** Follow the surrounding code. New functions under about 50 lines, new files under about 800 lines. No silent catches.
- **Language.** Code, comments and docs in English. Swedish game text unchanged.
- **Commits.** Author `sp1e <simon.pn@protonmail.com>`. Each message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Implementers commit; only the controller pushes.

## Review Focus

1. **Stories that stop an advance.** Today `character_event`, `event_chain` and the court story types stop a longer advance (`src/runtime/characterWorld.js:353`), `health_care` stops it separately (`:364`, `:387`), `ransom_offer` stops it only through the opt-in watch (`src/runtime/characterWatches.js:32`), and `punish_crime` and `plot_uncovered` do not stop it. Task A4 must keep exactly this. A test pins each type's current answer.
2. **Random draws.** Moving code must not reorder RNG calls. Task A2, A3 and A4 each run a replay test: a seeded campaign advanced 50 years gives an identical final state before and after the change.
3. **Old saves.** `normalizeCharacterSystem` on the fixture saves gives identical presentation before and after Track A.
4. **Library semantics.** The server store is synchronous over `fs`; the web store is asynchronous over IndexedDB. Track B keeps each store's exported functions, return shapes, error messages and transaction boundaries.
5. **Packaging.** No `server/` file imports from `src/` after any task. Task A5 keeps every re-export that non-test `src/` code still imports.

---

## Track A: `refactor/deepen-character-engine` (worktree `Attainder-wt/engine`)

Tasks run in order. Each starts from the previous task's commit.

### Task A1: The authored court check

**Files:**
- Modify: `server/characters/scenarioSeed.js` (121 lines), `server/historicalScenarios.js` (224 lines)
- Possibly create: `server/characters/courtSeedRules.js`
- Test: `server/historicalScenarios.test.js`, `src/runtime/characters/scenarioSeed.test.js`, plus a new test file for the shared check

**Evidence.** `server/historicalScenarios.js:82–104` and `server/characters/scenarioSeed.js:14–46` both check the id format, the reserved `person-<n>` namespace, parent cycles, `ENGINE_OFFICE_IDS` and `SUCCESSION_LAWS`. `scenarioSeed.js:43` says the law is "refused like the validator does". Each imports from the other's side (`scenarioSeed.js:2`, `historicalScenarios.js:5–6`). 6 of `scenarioSeed.js`'s 9 commits also changed `historicalScenarios.js`.

**Rulings.**
- The engine owns one check for "a court the engine can seed". It returns a reason code (or a list of them) and throws nothing.
- `historicalScenarios.js` calls it and maps a failure to its existing `failure(...)` codes. `scenarioSeed.js` calls it and throws its existing Swedish refusal. Both keep their current messages and codes.
- Dependency direction: `server/historicalScenarios.js` may import from `server/characters/`; nothing in `server/characters/` imports `server/historicalScenarios.js` after this task.

**Done when:** the five rules exist once, both callers use them, the import cycle is gone, the new check has its own tests, and the full suite passes.

### Task A2: The Företrädare module

**Files:**
- Create: `server/characters/representation.js` (Företrädare: who acts, who pays, who can act) and `server/characters/ledger.js` (event log, Minne, opinion causes)
- Modify: `server/characters/index.js:82–149` and `:479–553`, `characterCapacity.js` (47), `prisoners.js`, `governance.js`, `duels.js:20`, `echoes.js:24`, `factions.js:73`, `electors.js:15`, `src/runtime/characterWatches.js:19`, and the feature modules that take `hooks`
- Test: a new `src/runtime/characters/representation.test.js` (moves with the others in A5); the 46 test files that import `actionHooks`

**Evidence.** The rules from Kampanjidentitet to Företrädare and the controlled Politisk familj are private in `index.js:82–149` (`ruler`, `householdRepresentative`, `activeRepresentative`, `controlledFamily`, `realmExecutive`, `canRule`, `charge`). Feature modules reach them through `actionHooks(state)` (`index.js:538–553`), a bag of about 40 closures that `index.js` builds 59 times. Most used: logEvent 58, ruler 52, activeRepresentative 41, memory 37, controlledFamily 37, opinionCause 34, adult 29, charge 23. `resolveStory`'s `spend` (`:615`) repeats `charge`'s payer rule (`:147`). The controlled family is re-derived at `characterWatches.js:19` and `governance.js:124`. `characterCapacity.js:33` has no view of prisoners, so `isImprisoned` is called in 22 files. `duels.js:20` and `echoes.js:24` define the same `free` helper; `factions.js:73` and `electors.js:15` write variants. 46 of 80 engine test files import `actionHooks`, and several patch single closures (`feastOutcomes.test.js:138`, `partition.test.js:109`, `npcPlots.test.js:434`, `factions.test.js:372`).

**Rulings.**
- `representation.js` exports the representation and Mandat rules, one capacity query that includes imprisonment, and the payer rule. `resolveStory`'s `spend` uses the payer rule.
- `ledger.js` exports the event log, Minne and opinion-cause writes.
- Feature modules import both directly. The hooks bag keeps only the transitions that must call back into `index.js` (kill, crown, assignOffice, and any other the implementer proves cannot move without a cycle; list them in the report).
- Replace each duplicated `free` helper and each re-derived controlled family with the module's query where the semantics are identical. Where they differ, keep the local variant and say why in the report. `src/Game/Characters/courtShell.js:22` reads presentation data and stays as is.
- Tests that patched a closure build the state they need instead.
- Split the work into two commits if it helps: first the modules and the moves inside `index.js`, then the callers and tests.

**Done when:** the hooks bag holds transitions only, no feature module receives representation or ledger functions through `hooks`, the replay test passes, and the full suite passes.

### Task A3: The Succession module

**Files:**
- Modify: `server/characters/index.js:151–232` and `:307–341` (`meritScore`, `rulerCandidates`, `selectDeathSuccessor`, `getSuccessionForecast`, `reconcileLegalPosition`, `killPeople`), `succession.js` (114), `election.js` (111), `electors.js` (63), `partition.js` (48), `governance.js` (210)
- Test: a new succession interface test; `partition.test.js`, the election and succession tests

**Evidence.** The dispatch on succession law sits in `index.js:154`: merit inline, elective through `election.js` and `electors.js`, primogeniture through `succession.js`. Partition runs after crowning (`index.js:338`, `partition.js:40`). The outsider-election rule is written twice: `index.js:189` (`available && !incoming && law === 'elective'`) and `index.js:336` (`!successor && law === 'elective'`). `governance.js:36` receives `rulerCandidates` as an argument (`index.js:225`). Fixes `eb5dc9a` and `8fb5fcc` each changed `election.js`, `index.js` and `succession.js`. The partition tests reach the rule through `actionHooks(state).kill` (`partition.test.js:27`).

**Rulings.**
- `succession.js` becomes the Succession module. It owns the candidate order for all four laws (merit included), the outsider-election decision written once, the partition step and the legal-claim refresh. `election.js`, `electors.js` and `partition.js` stay as files the Succession module uses; other modules stop importing them.
- The forecast and `killPeople` call the same Succession function. `governance.js` imports from the Succession module instead of receiving `rulerCandidates` as an argument.
- Tests ask the Succession module for the successor without killing anyone. The partition tests stop going through `actionHooks(state).kill`.

**Done when:** each law has one home, the outsider rule appears once, the replay test passes, and the full suite passes.

### Task A4: The Berättelseförlopp registry

**Files:**
- Modify: `server/characters/index.js` (story branches in `rawStoryChoices` `:554`, `refreshStories` `:260–305`, `resolveStory` `:605–646`, the due-date list `:946`), `court.js:27–37` (the existing registry), `crimes.js`, `prisoners.js`, `npcPlots.js`, `storyDirector.js`, `eventChains.js`, `src/runtime/characterWorld.js:16`, `:353`, `:364`, `:387`, `src/runtime/characterWatches.js:32`
- Possibly create: `server/characters/storyTypes.js` (the registry)
- Test: a new registry test; `characterWorld.test.js`, `characterWorld.gate.test.js`

**Evidence.** `court.js:27–37` has one registry row per court story type with `choices`, `resolve`, `expiry` and `closedReason`; all 9 court types run through it. The other 12 types do not: `index.js` holds 33 lines with `story.type ===` for them. Four more lists decide what a type does: `index.js:946` (lapses on its due date), `characterWorld.js:353` `DECISION_STORY_TYPES` (stops a turn), `characterWorld.js:364` and `:387` (health_care), `characterWatches.js:32` (ransom watch). `characterWorld.js:16` imports `COURT_STORY_TYPES` to build its own list. A new story type can touch six places.

**Rulings.**
- Every story type gets a registry row with choices, resolve, refresh/expiry, closed reason, "lapses at dueAt" and "stops an advance". Rows record today's behaviour exactly (Review Focus 1).
- `index.js` dispatches choices, resolve and refresh through the registry only.
- The engine exports one query for "stories that stop an advance" (health care included as today). `characterWorld.js` uses it and stops importing `COURT_STORY_TYPES`; `DECISION_STORY_TYPES` is deleted. The ransom watch keeps its behaviour.
- One registry-wide test checks that every type has a row with every field, and one test per row pins its stop and lapse answers.

**Done when:** no `story.type ===` dispatch remains in `index.js` for registry concerns, the adapter holds no story-type list, the replay test passes, and the full suite passes.

### Task A5: Engine tests and contract beside the engine

**Files:**
- Move: the 80 engine test files in `src/runtime/characters/*.test.js` to `server/characters/`, and `src/runtime/characters/CONTRACT.md` to `server/characters/CONTRACT.md`
- Modify: links to CONTRACT.md across the repo; the moved tests' imports
- Delete: re-export files in `src/runtime/characters/` that no non-test `src/` code imports after the move

**Evidence.** The implementation is in `server/characters/` (61 modules, no tests). `src/runtime/characters/` holds 62 one-line re-exports, all 80 engine tests and CONTRACT.md. Each new engine module adds a re-export file (`8dd14ac`, `eb5dc9a`). `CONTRACT.md:236` gives the reason for the re-exports: installed desktop packages must import the engine without a source tree. The desktop package ships `server/**` and not `src/**`, and `server/` already holds tests.

**Rulings.**
- Use `git mv` so history follows. Moved tests import the implementation modules directly.
- Keep every re-export that non-test `src/` code imports. List the deleted ones in the report.
- Fix every link to CONTRACT.md (grep `CONTRACT.md`).

**Done when:** `server/characters/` holds its tests and contract, the test count of the full suite equals the count before the move, `npm run build` exits 0, and no dangling link to CONTRACT.md remains.

---

## Track B: `refactor/library-policy` (worktree `Attainder-wt/library`)

### Task B1: One Library policy for both stores

**Files:**
- Create: `server/library/libraryPolicy.js` (pure policy, importable by both the server and the Vite bundle)
- Modify: `server/libraryStore.js` (4093 lines, `fs`, synchronous), `src/runtime/web/libraryStore.js` (1914 lines, IndexedDB, asynchronous)
- Test: a new `server/library/libraryPolicy.test.js`; existing `server/libraryStore*.test.js` and `src/runtime/web/libraryStore.test.js`

**Evidence.** Both files implement the same library policy over different storage. `uniqueGameName` is identical line for line (server 3909–3922, web 1731–1745); the web file calls the other its "server twin" (1749). The shipped-start upgrade exists in both (server 1626–1663, web 1544–1566), as do `createGame`, `updateScenario`, `exportGameBundle` and `persistImportedGameBundle`. 36 of 53 commits to the web store also change the server store; since 25 October 7 of 8, including fix `c22fbf8`. The web store's test stubs `idb.js` and generated modules before it can load (`libraryStore.test.js:4–13`).

**Rulings.**
- Functional core: the policy module takes plain data and returns plain data (names, records to write, upgrade results). Each store keeps its own I/O and its own sync or async shape, so no server caller changes from sync to async.
- Where a duplicated function interleaves reads and writes so that a pure split is impossible, give that function an injected storage parameter with an in-memory adapter in its test, and explain in the report.
- The policy lives under `server/` because the desktop package does not ship `src/`. The web store imports it through Vite, as `src/runtime/characters/` already imports `server/characters/`.
- Both stores keep their exported functions, return shapes, error messages and transaction boundaries (Review Focus 4).

**Done when:** each duplicated policy function exists once in `libraryPolicy.js`, both stores call it, the policy tests run without stubbing `idb.js`, and the full suite passes.

---

## Track C: `refactor/court-year-answer-check` (worktree `Attainder-wt/answer-check`)

### Task C1: The court-year answer check

**Files:**
- Create: `src/Game/AI/courtYearAnswerCheck.js` (loads under plain `node`: no import of `main.jsx`, React or browser globals)
- Modify: `src/Game/AI/gameplay.js` (16 702 lines; `runJumpSegments` 13183–13677; flag sites 7784, 13272, 13363, 13394, 13488, 13622, 14280, 16351, 16399)
- Test: a new `src/Game/AI/courtYearAnswerCheck.test.js`; `courtYearWorldRepairs.test.js` (62 lines)

**Evidence.** The strict-or-repair policy for a model answer in a court campaign is inline in `validatePayload`: `const strict = Boolean(bundle.world.characterSystem) || !finalAttempt` (13394), then `captureGuard` (13488), then ledger and storyline strictness. `gameplay.js` imports `main.jsx` (line 3), so it cannot load under bare node; 19 test files read it as text. `courtYearWorldRepairs.test.js:14–22` matches regexes against the source of a call's arguments. Three fixes in three days (`2b83a7f`, `e0549e9`, `82d00ab`) each changed `gameplay.js` and that regex test. `bundle.world.characterSystem` serves as the court-campaign flag at the nine sites above.

**Rulings.**
- The new module takes "has a court" and "final attempt" (and whatever else the inline policy reads) and returns which checks run strict. It also exports the court-campaign predicate, and the nine flag sites use it.
- `runJumpSegments` asks the module and keeps its current control flow.
- Behavioural tests of the module replace the regex assertions in `courtYearWorldRepairs.test.js`. Keep one source guard that `gameplay.js` imports and calls the module, following the repo's existing source-guard pattern.
- "Fallback" in `gameplay.js` means the game's canned answer for a period, not the model Fallback list of ADR 0001/0002. Those ADRs are not touched.

**Done when:** the policy lives in the new module with behavioural tests, the regex assertions on call arguments are gone, and the full suite and build pass.
