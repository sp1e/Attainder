/*! Open Historia — library policy tests © 2026 Nicholas Krol, AGPL-3.0-or-later (see LICENSE). */
// Run: node --test server/library/libraryPolicy.test.js
//
// The policy takes plain data and returns plain data, so nothing here stubs
// idb.js, fs or a generated module.
import assert from "node:assert/strict";
import test from "node:test";
import {
  HUB_PROVENANCE_KEYS,
  SCENARIO_EDIT_KEYS,
  exportedGameBundle,
  gameOrderWithFirst,
  hasScenarioEdits,
  importedGameMeta,
  newGameMeta,
  pickHubProvenance,
  planShippedStartUpgrade,
  readGameBundleParts,
  shippedStartPackageCurrent,
  uniqueGameName,
} from "./libraryPolicy.js";
import { HISTORICAL_BOOKMARKS } from "../historicalStarts.js";

const DEFAULTS = {
  accentColor: "#2bc1f3", description: "Active playable game", eyebrow: "Game",
  heroSubtitle: "Playable campaign session", heroTitle: "Modern Day", name: "Modern Day Session",
  scenarioId: "default", subtitle: "Current campaign",
};

test("uniqueGameName keeps a free name and disambiguates an exact match only", () => {
  assert.equal(uniqueGameName("  Rome  ", []), "Rome");
  assert.equal(uniqueGameName("Rome", ["Rome (Imported)"]), "Rome");
  assert.equal(uniqueGameName("Rome", ["Rome"]), "Rome (Imported)");
  assert.equal(uniqueGameName("Rome", new Set(["Rome", "Rome (Imported)"])), "Rome (Imported 2)");
  assert.equal(uniqueGameName("Rome", ["Rome", "Rome (Imported)", "Rome (Imported 2)"]), "Rome (Imported 3)");
});

test("uniqueGameName falls back to Imported Game for a blank or missing name", () => {
  assert.equal(uniqueGameName(undefined, []), "Imported Game");
  assert.equal(uniqueGameName("   ", ["Imported Game"]), "Imported Game (Imported)");
  assert.equal(uniqueGameName(null, []), "Imported Game");
});

test("gameOrderWithFirst puts the id first and drops its earlier place", () => {
  assert.deepEqual(gameOrderWithFirst(["a", "b", "c"], "b"), ["b", "a", "c"]);
  assert.deepEqual(gameOrderWithFirst(["a"], "z"), ["z", "a"]);
  const order = ["a", "b"];
  gameOrderWithFirst(order, "b");
  assert.deepEqual(order, ["a", "b"], "the input is not mutated");
});

test("newGameMeta cascades request, source game, scenario, defaults in that order", () => {
  const scenarioSummary = { id: "rome", name: "Rome", accentColor: "#111111", description: "", heroSubtitle: "sub", heroTitle: "", subtitle: "" };
  const sourceGame = { name: "Seed", accentColor: "", description: "from game", eyebrow: "", coverImageContentType: "image/png",
    importedScenarioUnbound: true, importedScenarioName: "Old", importedScenarioOrigin: null, importedOriginalScenarioId: "x" };
  const meta = newGameMeta({
    request: { name: "  Mine ", accentColor: "  ", heroTitle: "Title", features: undefined },
    sourceGame, scenarioSummary, createdAt: "2026-01-01T00:00:00.000Z", defaults: DEFAULTS,
  });
  assert.equal(meta.name, "Mine");
  assert.equal(meta.accentColor, "#111111", "blank request and blank source fall through to the scenario");
  assert.equal(meta.description, "from game");
  assert.equal(meta.eyebrow, "Game", "falls through to the default");
  assert.equal(meta.heroSubtitle, "sub");
  assert.equal(meta.heroTitle, "Title");
  assert.equal(meta.subtitle, "Current campaign");
  assert.equal(meta.scenarioId, "rome");
  assert.equal(meta.coverImageContentType, "image/png");
  assert.equal(meta.importedScenarioUnbound, true);
  assert.equal(meta.importedOriginalScenarioId, "x");
  assert.equal(meta.createdAt, meta.updatedAt);
  assert.deepEqual(Object.keys(meta), ["features", "importedOriginalScenarioId", "importedScenarioUnbound", "importedScenarioName",
    "importedScenarioOrigin", "accentColor", "createdAt", "description", "eyebrow", "heroSubtitle", "heroTitle", "name",
    "scenarioId", "coverImageContentType", "subtitle", "updatedAt"]);
});

test("newGameMeta names an unnamed game after its seed and without a source takes nulls", () => {
  const scenarioSummary = { id: "rome", name: "Rome" };
  const meta = newGameMeta({ request: {}, sourceGame: null, scenarioSummary, createdAt: "t", defaults: DEFAULTS });
  assert.equal(meta.name, "Rome Session");
  assert.equal(meta.coverImageContentType, null);
  assert.equal(meta.importedScenarioUnbound, false);
  assert.equal(meta.importedScenarioName, null);
  const seeded = newGameMeta({ request: {}, sourceGame: { name: "Campaign" }, scenarioSummary, createdAt: "t", defaults: DEFAULTS });
  assert.equal(seeded.name, "Campaign Session");
});

test("readGameBundleParts refuses what is not a bundle and keeps the store's messages", () => {
  const accepted = new Set(["open-historia-game-bundle/1"]);
  assert.throws(() => readGameBundleParts(null, accepted), /^Error: Game bundle must be a JSON object\.$/);
  assert.throws(() => readGameBundleParts("x", accepted), /Game bundle must be a JSON object\./);
  assert.throws(() => readGameBundleParts({ schema: "other" }, accepted), /^Error: Unsupported game bundle schema\.$/);
  const parts = readGameBundleParts({ schema: "open-historia-game-bundle/1", game: [], data: null, scenarioRef: { scenarioId: "  rome " } }, accepted);
  assert.deepEqual(parts.meta, [], "an array is an object, so it is kept as given");
  assert.deepEqual(parts.data, {});
  assert.equal(parts.originalScenarioId, "rome");
  assert.equal(readGameBundleParts({ schema: "open-historia-game-bundle/1" }, accepted).originalScenarioId, "");
});

test("importedGameMeta keeps the sender's dates and records what the map was called", () => {
  const meta = importedGameMeta({
    meta: { name: "N", createdAt: " 2020-01-01 ", updatedAt: "", accentColor: " #fff ", features: undefined },
    ref: { scenarioName: " Rome ", hubOrigin: undefined },
    originalScenarioId: "rome", scenarioId: "unresolved-map", unresolved: true, name: "N (Imported)",
    arrivedAt: "2026-02-02T00:00:00.000Z", defaults: DEFAULTS,
  });
  assert.equal(meta.createdAt, "2020-01-01");
  assert.equal(meta.updatedAt, "2026-02-02T00:00:00.000Z");
  assert.equal(meta.importedAt, "2026-02-02T00:00:00.000Z");
  assert.equal(meta.accentColor, "#fff");
  assert.equal(meta.description, "Active playable game");
  assert.equal(meta.importedScenarioName, "Rome");
  assert.equal(meta.importedOriginalScenarioId, "rome");
  assert.equal(meta.importedScenarioUnbound, false);
  assert.equal(meta.name, "N (Imported)");
  assert.equal(meta.scenarioId, "unresolved-map");
  assert.deepEqual(Object.keys(meta), ["accentColor", "features", "createdAt", "description", "eyebrow", "heroSubtitle", "heroTitle",
    "importedScenarioName", "importedOriginalScenarioId", "importedScenarioUnbound", "importedScenarioOrigin", "importedAt",
    "name", "scenarioId", "subtitle", "updatedAt"]);
});

test("importedGameMeta: a resolved map has no original id, a map with no id is unbound", () => {
  const resolved = importedGameMeta({ meta: {}, ref: { scenarioName: "" }, originalScenarioId: "rome", scenarioId: "rome", unresolved: false, name: "x", arrivedAt: "t", defaults: DEFAULTS });
  assert.equal(resolved.importedOriginalScenarioId, null);
  assert.equal(resolved.importedScenarioName, null);
  assert.equal(resolved.importedScenarioUnbound, false);
  const unbound = importedGameMeta({ meta: {}, ref: {}, originalScenarioId: "", scenarioId: "unresolved-map", unresolved: true, name: "x", arrivedAt: "t", defaults: DEFAULTS });
  assert.equal(unbound.importedOriginalScenarioId, null);
  assert.equal(unbound.importedScenarioUnbound, true);
});

const gameSummary = (over = {}) => ({
  accentColor: "#abc", createdAt: "c", features: { a: 1 }, description: "d", eyebrow: "e", heroSubtitle: "hs", heroTitle: "ht",
  name: "n", subtitle: "s", updatedAt: "u", scenarioId: "rome", importedScenarioUnbound: false,
  importedOriginalScenarioId: null, importedScenarioOrigin: null, importedScenarioName: null, ...over,
});

test("exportedGameBundle names the scenario by its own name and measures its size", () => {
  const bundle = exportedGameBundle({
    schema: "S", builtInIds: new Set(["default"]), game: gameSummary(), scenario: { name: "Rome", hubOrigin: null },
    scenarioBytes: 42, data: { world: {} }, exportedAt: "now",
  });
  assert.deepEqual(Object.keys(bundle), ["data", "exportedAt", "game", "schema", "scenarioRef"]);
  // The server writes this bundle to disk, so its key order is part of its bytes.
  assert.deepEqual(Object.keys(bundle.game), ["accentColor", "createdAt", "features", "description", "eyebrow",
    "heroSubtitle", "heroTitle", "name", "subtitle", "updatedAt"]);
  assert.deepEqual(Object.keys(bundle.scenarioRef), ["builtIn", "hubOrigin", "missing", "scenarioId", "scenarioBytes", "scenarioName"]);
  assert.equal(bundle.schema, "S");
  assert.equal(bundle.exportedAt, "now");
  assert.deepEqual(bundle.scenarioRef, { builtIn: false, hubOrigin: null, missing: false, scenarioId: "rome", scenarioBytes: 42, scenarioName: "Rome" });
  assert.equal(bundle.game.createdAt, "c");
  assert.deepEqual(bundle.game.features, { a: 1 });
});

test("exportedGameBundle for a missing map passes on what the sender called it", () => {
  const bundle = exportedGameBundle({
    schema: "S", builtInIds: new Set(["rome"]),
    game: gameSummary({ importedOriginalScenarioId: "orig", importedScenarioName: "Old Name", importedScenarioOrigin: null }),
    scenario: { missing: true }, scenarioBytes: 0, data: {}, exportedAt: "now",
  });
  assert.equal(bundle.scenarioRef.missing, true);
  assert.equal(bundle.scenarioRef.scenarioId, "orig");
  assert.equal(bundle.scenarioRef.scenarioName, "Old Name");
  assert.equal(bundle.scenarioRef.scenarioBytes, 0);
  assert.equal(bundle.scenarioRef.builtIn, true, "builtIn answers for this game's own scenario id");
});

test("exportedGameBundle: an unbound game carries no scenario id and a missing one falls back to the game's", () => {
  const unbound = exportedGameBundle({ schema: "S", builtInIds: new Set(), game: gameSummary({ importedScenarioUnbound: true }), scenario: { name: "R" }, scenarioBytes: 1, data: {}, exportedAt: "n" });
  assert.equal(unbound.scenarioRef.scenarioId, null);
  const bare = exportedGameBundle({ schema: "S", builtInIds: new Set(), game: gameSummary(), scenario: { missing: true }, scenarioBytes: 0, data: {}, exportedAt: "n" });
  assert.equal(bare.scenarioRef.scenarioId, "rome");
  assert.equal(bare.scenarioRef.scenarioName, "rome");
  const nameless = exportedGameBundle({ schema: "S", builtInIds: new Set(), game: gameSummary(), scenario: { name: "" }, scenarioBytes: 1, data: {}, exportedAt: "n" });
  assert.equal(nameless.scenarioRef.scenarioName, "rome");
});

test("a hub link is exported only while the copy is unedited (fetchableHubOrigin)", () => {
  const origin = { postId: 7, bundleUrl: "https://example.test/x.json", syncedAt: "t" };
  const edited = exportedGameBundle({ schema: "S", builtInIds: new Set(), game: gameSummary(), scenario: { name: "R", hubOrigin: { ...origin, editedAt: "2026-03-03T00:00:00.000Z" } }, scenarioBytes: 1, data: {}, exportedAt: "n" });
  assert.equal(edited.scenarioRef.hubOrigin, null);
  const clean = exportedGameBundle({ schema: "S", builtInIds: new Set(), game: gameSummary(), scenario: { name: "R", hubOrigin: origin }, scenarioBytes: 1, data: {}, exportedAt: "n" });
  assert.deepEqual(clean.scenarioRef.hubOrigin, origin);
});

test("pickHubProvenance picks only the bookkeeping keys the body carries", () => {
  assert.deepEqual(HUB_PROVENANCE_KEYS, ["hubOrigin", "hubPublished", "hubReviews"]);
  assert.deepEqual(pickHubProvenance({ hubOrigin: null, name: "x", hubReviews: [] }), { hubOrigin: null, hubReviews: [] });
  assert.deepEqual(pickHubProvenance(undefined), {});
  assert.deepEqual(pickHubProvenance(null), {});
});

test("hasScenarioEdits counts a defined edit key and nothing else", () => {
  assert.deepEqual(SCENARIO_EDIT_KEYS, ["accentColor", "countryNameOverrides", "description", "eyebrow", "features", "heroSubtitle",
    "heroTitle", "name", "subtitle", "game", "gamePatch", "prompts", "promptsPatch", "storage", "world", "worldPatch"]);
  assert.equal(hasScenarioEdits({ hubOrigin: null }), false);
  assert.equal(hasScenarioEdits({ name: undefined }), false);
  assert.equal(hasScenarioEdits({ name: "x" }), true);
  assert.equal(hasScenarioEdits({ worldPatch: {} }), true);
  assert.equal(hasScenarioEdits({ setActive: true }), false);
  assert.equal(hasScenarioEdits(undefined), false);
});

const entry = { id: "rome", contentVersion: "2.0.0" };
const stored = (version, extra = {}) => ({ meta: { ...extra }, data: { world: { historicalScenario: { contentId: "rome", contentVersion: version } }, game: {} } });

test("planShippedStartUpgrade replaces an older copy, tracks a current untracked one and skips the rest", () => {
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: stored("1.0.0"), entry }), "replace");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: stored("2.0.0"), entry }), "track");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: stored("2.0.0", { shippedContentFingerprint: "f" }), entry }), "skip");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: stored("3.0.0"), entry }), "skip", "a newer copy stays");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: stored("1.0.0", { restoreOnly: true }), entry }), "skip");
});

test("planShippedStartUpgrade leaves a deleted start deleted and a missing copy alone", () => {
  assert.equal(planShippedStartUpgrade({ inManifest: false, stored: stored("1.0.0"), entry }), "skip");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: null, entry }), "skip");
  assert.equal(planShippedStartUpgrade({ inManifest: true, stored: { meta: {}, data: { world: {}, game: {} } }, entry }), "skip");
});

test("shippedStartPackageCurrent accepts a package only at the version the list names", () => {
  const real = HISTORICAL_BOOKMARKS[0];
  const pkg = (version) => ({ data: { world: { historicalScenario: { contentVersion: version } } } });
  assert.equal(shippedStartPackageCurrent(pkg(real.contentVersion), real), true);
  assert.equal(shippedStartPackageCurrent(pkg("0.0.0"), real), false);
  assert.equal(shippedStartPackageCurrent(null, real), false);
  assert.equal(shippedStartPackageCurrent({ data: {} }, real), false);
});
