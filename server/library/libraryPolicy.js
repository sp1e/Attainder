/*! Open Historia — library policy © 2026 Nicholas Krol, AGPL-3.0-or-later (see LICENSE). */
// The rules the two library stores share. server/libraryStore.js keeps files and is
// synchronous; src/runtime/web/libraryStore.js keeps IndexedDB records and is
// asynchronous. Everything here takes plain data and returns plain data, so each
// store keeps its own I/O, its own sync or async shape and its own transaction
// boundaries, and neither can drift from the other on what a name, a meta record
// or an export bundle looks like.
//
// Pure ESM with no node or browser imports: the desktop package ships server/**
// and the web build bundles this file through Vite.

import { normalizeFeatureOverrides } from "../gameFeatures.js";
import { fetchableHubOrigin, normalizeHubOrigin } from "../hubProvenance.js";
import { shippedStartNeedsUpgrade, shippedStartUntracked } from "../historicalStarts.js";

const text = (value) => String(value ?? "").trim();

// --- Game names and order ---------------------------------------------------

// The sender chose the name and it is information; mangling every import to guard
// against a collision that usually is not there costs more than it saves. So keep
// it, and disambiguate only on an exact match. `takenNames` is every game's name.
export const uniqueGameName = (requested, takenNames) => {
  const name = text(requested) || "Imported Game";
  const taken = new Set(takenNames);

  if (!taken.has(name)) return name;

  let candidate = `${name} (Imported)`;
  let attempt = 2;
  while (taken.has(candidate)) {
    candidate = `${name} (Imported ${attempt})`;
    attempt += 1;
  }
  return candidate;
};

// A new or imported game goes first in the library's order.
export const gameOrderWithFirst = (order, id) => [id, ...order.filter((entry) => entry !== id)];

// --- New game ---------------------------------------------------------------

// The meta of a game made from a scenario or copied from another game. Each field
// takes the request first, then the game it copies, then the scenario, then the
// defaults. `sourceGame` is null unless the game is a copy; `scenarioSummary` is
// the copied game's scenario or the chosen one; `defaults` is DEFAULT_GAME_META.
export const newGameMeta = ({ request, sourceGame, scenarioSummary, createdAt, defaults }) => {
  const seedName = sourceGame?.name ?? scenarioSummary.name;
  return {
    features: normalizeFeatureOverrides(request.features ?? sourceGame?.features),
    importedOriginalScenarioId: sourceGame?.importedOriginalScenarioId ?? null,
    importedScenarioUnbound: sourceGame?.importedScenarioUnbound === true,
    importedScenarioName: sourceGame?.importedScenarioName ?? null,
    importedScenarioOrigin: sourceGame?.importedScenarioOrigin ?? null,
    accentColor: text(request.accentColor) || sourceGame?.accentColor || scenarioSummary.accentColor || defaults.accentColor,
    createdAt,
    description: text(request.description) || sourceGame?.description || scenarioSummary.description || defaults.description,
    eyebrow: text(request.eyebrow) || sourceGame?.eyebrow || defaults.eyebrow,
    heroSubtitle: text(request.heroSubtitle) || sourceGame?.heroSubtitle || scenarioSummary.heroSubtitle || defaults.heroSubtitle,
    heroTitle: text(request.heroTitle) || sourceGame?.heroTitle || scenarioSummary.heroTitle || defaults.heroTitle,
    name: text(request.name) || `${seedName} Session`,
    scenarioId: scenarioSummary.id,
    coverImageContentType: sourceGame?.coverImageContentType ?? null,
    subtitle: text(request.subtitle) || sourceGame?.subtitle || scenarioSummary.subtitle || defaults.subtitle,
    updatedAt: createdAt,
  };
};

// --- Import of a game bundle ------------------------------------------------

const objectOr = (value) => (value && typeof value === "object" ? value : {});

// The shape checks both stores make before validating a game bundle, and the parts
// they read from it. The messages are the stores' own.
export const readGameBundleParts = (bundle, acceptedSchemas) => {
  if (!bundle || typeof bundle !== "object") throw new Error("Game bundle must be a JSON object.");
  if (!acceptedSchemas.has(bundle.schema)) throw new Error("Unsupported game bundle schema.");
  const ref = objectOr(bundle.scenarioRef);
  return { meta: objectOr(bundle.game), data: objectOr(bundle.data), ref, originalScenarioId: text(ref.scenarioId) };
};

// The meta of an imported game. The sender's dates travel, so a campaign does not
// report itself as begun the moment it arrived; importedAt is the arrival.
// `unresolved` is true when this install has no copy of the map, in which case
// `scenarioId` is a placeholder and the sender's id is kept in importedOriginalScenarioId.
export const importedGameMeta = ({ meta, ref, originalScenarioId, scenarioId, unresolved, name, arrivedAt, defaults }) => ({
  accentColor: text(meta.accentColor) || defaults.accentColor,
  features: normalizeFeatureOverrides(meta.features),
  createdAt: text(meta.createdAt) || arrivedAt,
  description: text(meta.description) || defaults.description,
  eyebrow: text(meta.eyebrow) || defaults.eyebrow,
  heroSubtitle: text(meta.heroSubtitle) || defaults.heroSubtitle,
  heroTitle: text(meta.heroTitle) || defaults.heroTitle,
  // What the SENDER called the scenario: a scenario this install does not have is
  // shown by its id, and an id is not what a player has to go and ask the sender for.
  importedScenarioName: text(ref.scenarioName) || null,
  importedOriginalScenarioId: unresolved ? originalScenarioId || null : null,
  importedScenarioUnbound: !originalScenarioId,
  // Whether the sender believed the map could still be fetched.
  importedScenarioOrigin: normalizeHubOrigin(ref.hubOrigin),
  importedAt: arrivedAt,
  name,
  scenarioId,
  subtitle: text(meta.subtitle) || defaults.subtitle,
  updatedAt: text(meta.updatedAt) || arrivedAt,
});

// --- Export of a game bundle ------------------------------------------------

// What a game travels as. `game` is the game's meta (name, dates, features and the
// imported* fields), `scenario` its scenario's summary with `missing: true` when
// this install has no copy, `scenarioBytes` the map's size (0 when missing).
// The sender's dates go out as the record has them, so an import does not mint its own.
export const exportedGameBundle = ({ schema, builtInIds, game, scenario, scenarioBytes, data, exportedAt }) => ({
  data,
  exportedAt,
  game: {
    accentColor: game.accentColor,
    createdAt: game.createdAt,
    features: game.features,
    description: game.description,
    eyebrow: game.eyebrow,
    heroSubtitle: game.heroSubtitle,
    heroTitle: game.heroTitle,
    name: game.name,
    subtitle: game.subtitle,
    updatedAt: game.updatedAt,
  },
  schema,
  // Enough for the receiving install to decide whether it can open this game, and
  // to say what is missing when it cannot. `builtIn` and `hubOrigin` are the
  // SENDER'S answers. A missing map has nothing to embed, so the zip travels as a
  // pointer, and its name must not decay to an id when handed on again.
  scenarioRef: {
    builtIn: builtInIds.has(game.scenarioId),
    // Only a copy that is still the post's file can be fetched again; an edited
    // one keeps its link but travels in the zip (hubProvenance.js).
    hubOrigin: fetchableHubOrigin(scenario?.missing ? game.importedScenarioOrigin : scenario?.hubOrigin),
    missing: Boolean(scenario?.missing),
    scenarioId: game.importedScenarioUnbound ? null : scenario?.missing ? game.importedOriginalScenarioId || game.scenarioId : game.scenarioId,
    scenarioBytes,
    scenarioName: scenario?.missing
      ? game.importedScenarioName || game.scenarioId
      : scenario?.name || game.scenarioId,
  },
});

// --- Scenario update --------------------------------------------------------

// The hub bookkeeping a scenario write may carry (server/hubProvenance.js):
// hubOrigin (null unlinks the scenario from the post it was downloaded from),
// hubPublished (the player's own post) and hubReviews (suggestions reviewed).
export const HUB_PROVENANCE_KEYS = ["hubOrigin", "hubPublished", "hubReviews"];

export const pickHubProvenance = (body) =>
  Object.fromEntries(HUB_PROVENANCE_KEYS.filter((key) => Object.hasOwn(body ?? {}, key)).map((key) => [key, body[key]]));

// What counts as an edit next to that bookkeeping: a write that carries only
// bookkeeping must not stamp updatedAt or mark a downloaded copy as changed.
export const SCENARIO_EDIT_KEYS = [
  "accentColor", "countryNameOverrides", "description", "eyebrow", "features", "heroSubtitle", "heroTitle", "name", "subtitle",
  "game", "gamePatch", "prompts", "promptsPatch", "storage", "world", "worldPatch",
];

export const hasScenarioEdits = (body) => SCENARIO_EDIT_KEYS.some((key) => (body ?? {})[key] !== undefined);

// --- Shipped historical starts ----------------------------------------------

// What an install does with one shipped start at startup, from its stored copy
// ({ meta, data } or null), the entry the list names and whether the start is still
// in the scenario order (a start the player deleted stays deleted).
//   "replace"  the copy is older than the shipped start
//   "track"    the copy is current but has no fingerprint (shippedStartUntracked)
//   "skip"     nothing to do
// A copy that is older and one that is current cannot both hold, so the order of
// the two checks does not matter.
export const planShippedStartUpgrade = ({ inManifest, stored, entry }) => {
  if (!inManifest || !stored) return "skip";
  if (shippedStartNeedsUpgrade(stored, entry)) return "replace";
  if (shippedStartUntracked(stored, entry)) return "track";
  return "skip";
};

// A package at another version than the list names would be replaced again on
// every start, so it is left alone.
export const shippedStartPackageCurrent = (bundle, entry) =>
  bundle?.data?.world?.historicalScenario?.contentVersion === entry.contentVersion;
