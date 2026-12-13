/*! Open Historia — a border moves for held ground or agreement, never for a declaration © 2026 Nicholas Krol, AGPL-3.0-or-later (see LICENSE). */
// Run: node --test src/runtime/gameState.territoryBasis.test.js
//
// Needs node_modules: gameState.js reaches assets.js, which imports maplibre-gl.
// The vocabulary itself is tested bare in territoryBasis.test.js.
//
// The net in applyPolityAndTerritoryImpacts, and the field's trip through a
// save. The turn validator normally screens a jump's answer first and tells the
// model what it did; these cover the impacts that never meet it — the Game
// Master console, a project's stored completion effects, a hand-edited save —
// and the one property everything else rests on: an entry that does NOT state a
// basis behaves exactly as it did before the field existed.

import test from "node:test";
import assert from "node:assert/strict";
import { applyEventImpactsToWorld, normalizeEvents, normalizeWorldState } from "./gameState.js";
import { createCharacterSystem } from "./characters/index.js";

const event = (impacts) => ({ date: "1936-05-09", title: "Test", description: "test", impacts });
const world = () => ({
  polityOverrides: {},
  regionOwnershipOverrides: { TIGRAY: "Ethiopia", SHEWA: "Ethiopia", HARAR: "Ethiopia" },
});

test("a transfer that states no basis moves the border, as it always has", () => {
  const { world: next } = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({ regionTransfers: [{ regionId: "SHEWA", fromCode: "Ethiopia", toCode: "Italy" }] })],
  });
  assert.equal(next.regionOwnershipOverrides.SHEWA, "Italy");
  assert.equal(next.regionClaimants.SHEWA, undefined);
});

test("held ground and agreement move the border", () => {
  const { world: next } = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({
      regionTransfers: [{ regionId: "SHEWA", fromCode: "Ethiopia", toCode: "Italy", basis: "treaty" }],
      regionControlOps: [{ op: "control", regionId: "HARAR", fromCode: "Ethiopia", toCode: "Italy", basis: "occupation" }],
    })],
  });
  assert.equal(next.regionOwnershipOverrides.SHEWA, "Italy");
  assert.equal(next.regionOwnershipOverrides.HARAR, "Italy");
});

test("a proclaimed annexation of land not held leaves the border alone and stripes the region", () => {
  const { world: next } = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({ regionTransfers: [{ regionId: "TIGRAY", fromCode: "Ethiopia", toCode: "Italy", basis: "claim" }] })],
  });
  assert.equal(next.regionOwnershipOverrides.TIGRAY, "Ethiopia", "the border did not move");
  assert.equal(next.regionSovereigntyOverrides?.TIGRAY, undefined, "and neither did the title");
  assert.deepEqual(next.regionClaimants.TIGRAY, ["Italy"], "the declaration is on the map as a dispute");
});

test("a threat and a raid change nothing at all", () => {
  const { world: next } = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({
      regionTransfers: [{ regionId: "TIGRAY", fromCode: "Ethiopia", toCode: "Italy", basis: "threat" }],
      regionControlOps: [{ op: "control", regionId: "HARAR", fromCode: "Ethiopia", toCode: "Italy", basis: "raid" }],
    })],
  });
  assert.equal(next.regionOwnershipOverrides.TIGRAY, "Ethiopia");
  assert.equal(next.regionOwnershipOverrides.HARAR, "Ethiopia");
  assert.equal(next.regionClaimants.TIGRAY, undefined);
  assert.equal(next.regionClaimants.HARAR, undefined);
});

test("a claim by a polity nobody has heard of still founds it, like any other claim", () => {
  const { world: next } = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({ regionTransfers: [{ regionId: "TIGRAY", fromCode: "Ethiopia", toCode: "Tigrayan Provisional Council", basis: "claim" }] })],
  });
  assert.deepEqual(next.regionClaimants.TIGRAY, ["Tigrayan Provisional Council"]);
  assert.ok(next.polityOverrides["Tigrayan Provisional Council"], "the claimant exists afterwards");
  assert.equal(next.regionOwnershipOverrides.TIGRAY, "Ethiopia");
});

test("the claim a screened transfer leaves behind is settled by a real transfer later", () => {
  const first = applyEventImpactsToWorld({
    colors: {},
    world: world(),
    events: [event({ regionTransfers: [{ regionId: "TIGRAY", fromCode: "Ethiopia", toCode: "Italy", basis: "claim" }] })],
  });
  const second = applyEventImpactsToWorld({
    colors: first.colors,
    world: first.world,
    events: [event({ regionTransfers: [{ regionId: "TIGRAY", fromCode: "Ethiopia", toCode: "Italy", basis: "occupation" }] })],
  });
  assert.equal(second.world.regionOwnershipOverrides.TIGRAY, "Italy");
  assert.equal(second.world.regionClaimants.TIGRAY, undefined, "the dispute ends when the ground is taken");
});

test("the basis survives a save, a synonym is folded, and an entry without one is unchanged", () => {
  const [stored] = normalizeEvents(JSON.parse(JSON.stringify([event({
    regionTransfers: [
      { regionId: "A", toCode: "Italy", basis: "Proclamation" },
      { regionId: "B", toCode: "Italy", basis: "vibes" },
      { regionId: "C", toCode: "Italy" },
    ],
    regionControlOps: [{ op: "control", regionId: "D", fromCode: "Ethiopia", toCode: "Italy", basis: "liberation" }],
  })])));
  assert.equal(stored.impacts.regionTransfers[0].basis, "claim");
  assert.equal("basis" in stored.impacts.regionTransfers[1], false, "an unknown word is treated as absent");
  // Byte-for-byte what a transfer looked like before the field existed.
  assert.deepEqual(stored.impacts.regionTransfers[2], { fromCode: "", note: "", regionId: "C", regionName: "", toCode: "Italy" });
  assert.equal(stored.impacts.regionControlOps[0].basis, "occupation");
});

test("only the newest receipt keeps its notes, and an entry above it that has none does not cost them", () => {
  const receipt = (text) => ({ applied: { events: 2 }, notes: [{ kind: "dropped", text }] });
  const normalized = normalizeWorldState({
    simulationHistory: [
      { mode: "game-master", date: "1936-06-02", summary: "a correction" },
      { mode: "jump", date: "1936-06-01", receipt: receipt("the newest jump's note") },
      { mode: "jump", date: "1936-03-01", receipt: receipt("an older jump's note") },
      { mode: "jump", date: "1935-12-01", receipt: "not a receipt" },
    ],
  }).simulationHistory;

  assert.equal("receipt" in normalized[0], false);
  assert.deepEqual(normalized[1].receipt.notes, [{ kind: "dropped", text: "the newest jump's note" }]);
  assert.deepEqual(normalized[2].receipt.notes, [], "older turns keep their counts alone");
  assert.equal(normalized[2].receipt.applied.events, 2);
  assert.equal("receipt" in normalized[3], false, "a malformed receipt is dropped, not kept raw");

  // And it is stable: what was written is what is read back.
  const again = normalizeWorldState(JSON.parse(JSON.stringify({ simulationHistory: normalized }))).simulationHistory;
  assert.deepEqual(again, normalized);
});

// Seat-marker realms (a realm drawn as its seat alone, with no mapped region): the seat is the
// realm's held territory. An event can take it, and only then can the realm end.
const historicalWorld = () => ({
  historicalScenario: { kind: "historical",
    polities: [{ id: "frankia", nameSv: "F" }, { id: "copan", nameSv: "Copán", territory: { mode: "seat-marker" } }, { id: "uyghur-khaganate", nameSv: "U", territory: { mode: "seat-marker" } }],
    settlements: [{ id: "aachen", polityId: "frankia", placement: "inside" }, { id: "copan-site", polityId: "copan", placement: "marker" }, { id: "ordu-baliq", polityId: "uyghur-khaganate", placement: "marker" }] },
  polityOverrides: { frankia: { name: "F", status: "active" }, copan: { name: "Copán", status: "active" }, "uyghur-khaganate": { name: "U", status: "active" } },
  regionOwnershipOverrides: { r1: "frankia", r2: "frankia", "physical-1199": "" },
});
const historicalEvent = (impacts, extra = {}) => ({ date: "0801-01-01", title: "Test", description: "test", source: "ai", impacts, ...extra });
const applyHistorical = (impacts, start = historicalWorld()) =>
  applyEventImpactsToWorld({ colors: {}, world: start, events: [historicalEvent(impacts)] }).world;
const DISSOLVE_COPAN = { polityChanges: [{ code: "copan", operation: "dissolve" }] };
const TAKE_COPAN_SEAT = { seatChanges: [{ settlementId: "copan-site", status: "lost" }] };
// A Copán realm campaign on the same world: the character polity is protected from non-engine events.
const copanCampaign = () => ({ ...historicalWorld(),
  characterSystem: createCharacterSystem({ polityId: "copan", polityName: "Copán", date: "0800-12-25", seed: 17 }) });

test("a historical transfer of unowned land is refused and the land stays unowned", () => {
  const next = applyHistorical({ regionTransfers: [{ regionId: "physical-1199", fromCode: "", toCode: "copan" }] });
  assert.notEqual(next.regionOwnershipOverrides["physical-1199"], "copan");
  assert.equal(next.regionSovereigntyOverrides?.["physical-1199"], undefined);
  const ordinary = applyEventImpactsToWorld({ colors: {}, world: world(),
    events: [event({ regionTransfers: [{ regionId: "OGADEN", fromCode: "", toCode: "Italy" }] })] }).world;
  assert.equal(ordinary.regionOwnershipOverrides.OGADEN, "Italy", "outside a historical world unowned land can still be handed over");
});

test("an event that takes a seat-marker realm's seat marks it lost and keeps the realm alive", () => {
  const next = applyHistorical(TAKE_COPAN_SEAT);
  assert.deepEqual(next.lostSeatIds, ["copan-site"]);
  assert.equal(next.polityOverrides.copan.status, "active");
});

test("an event that dissolves a seat-marker realm and takes its seat ends it", () => {
  assert.equal(applyHistorical({ ...TAKE_COPAN_SEAT, ...DISSOLVE_COPAN }).polityOverrides.copan.status, "dissolved");
});

test("a bare dissolve of a seat-marker realm that still holds its seat is refused", () => {
  assert.equal(applyHistorical(DISSOLVE_COPAN).polityOverrides.copan.status, "active");
});

test("a non-engine event that dissolves the Copán character realm and takes its seat ends it", () => {
  const next = applyHistorical({ ...TAKE_COPAN_SEAT, ...DISSOLVE_COPAN }, copanCampaign());
  assert.equal(next.polityOverrides.copan.status, "dissolved");
  assert.equal(next.characterSystem.realm.alive, false);
});

test("a bare non-engine dissolve of the Copán character realm is refused", () => {
  const next = applyHistorical(DISSOLVE_COPAN, copanCampaign());
  assert.equal(next.polityOverrides.copan.status, "active");
  assert.equal(next.characterSystem.realm.alive, true);
});

test("seatChanges that name no unlost seat-marker seat are dropped", () => {
  const next = applyHistorical({ seatChanges: [
    { settlementId: "aachen", status: "lost" },
    { settlementId: "nowhere", status: "lost" },
    { settlementId: "copan-site", status: "taken" },
  ] });
  assert.equal(Object.hasOwn(next, "lostSeatIds"), false);
  assert.equal(next.polityOverrides.copan.status, "active");
});

test("a seat already lost cannot be lost again", () => {
  const once = applyHistorical(TAKE_COPAN_SEAT);
  assert.deepEqual(applyHistorical(TAKE_COPAN_SEAT, once).lostSeatIds, ["copan-site"]);
});

test("lost seats survive normalization and junk is dropped", () => {
  assert.deepEqual(normalizeWorldState({ lostSeatIds: ["b", "a", "a", "", 7] }).lostSeatIds, ["a", "b"]);
  assert.equal(Object.hasOwn(normalizeWorldState({}), "lostSeatIds"), false);
  assert.equal(Object.hasOwn(normalizeWorldState({ lostSeatIds: ["", 7] }), "lostSeatIds"), false);
});

test("a seat-marker realm that gains a region and loses it again still holds its seat", () => {
  const gained = applyHistorical({ regionTransfers: [{ regionId: "r1", fromCode: "frankia", toCode: "uyghur-khaganate" }] });
  assert.equal(gained.regionOwnershipOverrides.r1, "uyghur-khaganate");
  const lost = applyHistorical({ regionTransfers: [{ regionId: "r1", fromCode: "uyghur-khaganate", toCode: "frankia" }] }, gained);
  assert.equal(lost.regionOwnershipOverrides.r1, "frankia");
  const dissolved = applyHistorical({ polityChanges: [{ code: "uyghur-khaganate", operation: "dissolve" }] }, lost);
  assert.equal(dissolved.polityOverrides["uyghur-khaganate"].status, "active");
});

test("an event without seatChanges stores impacts without the key", () => {
  assert.equal(Object.hasOwn(normalizeEvents([event({})])[0].impacts, "seatChanges"), false);
  assert.equal(Object.hasOwn(normalizeEvents([event({ seatChanges: [{ settlementId: "x", status: "taken" }] })])[0].impacts, "seatChanges"), false);
  assert.deepEqual(normalizeEvents([event(TAKE_COPAN_SEAT)])[0].impacts.seatChanges, TAKE_COPAN_SEAT.seatChanges);
});

// A model that names the seat by its name or by the realm's id still takes that realm's unlost marker seat.
test("a seatChanges entry that names the seat's name or the realm's id takes that realm's seat", () => {
  const named = () => { const start = historicalWorld(); start.historicalScenario.settlements[1].nameSv = "Copán"; return start; };
  assert.deepEqual(applyHistorical({ seatChanges: [{ settlementId: "Copán", status: "lost" }] }, named()).lostSeatIds, ["copan-site"]);
  assert.deepEqual(applyHistorical({ seatChanges: [{ settlementId: "copan", status: "lost" }] }, named()).lostSeatIds, ["copan-site"]);
  assert.deepEqual(applyHistorical({ seatChanges: [{ settlementId: "uyghur-khaganate", status: "lost" }] }).lostSeatIds, ["ordu-baliq"]);
  // A mapped realm's id or a seat already lost resolves to nothing.
  assert.equal(Object.hasOwn(applyHistorical({ seatChanges: [{ settlementId: "frankia", status: "lost" }] }), "lostSeatIds"), false);
  const once = applyHistorical(TAKE_COPAN_SEAT, named());
  assert.deepEqual(applyHistorical({ seatChanges: [{ settlementId: "Copán", status: "lost" }] }, once).lostSeatIds, ["copan-site"]);
});

// R8 for de-facto control: unowned historical land is unknown control, and no capture or contest changes that.
test("a historical control op on unowned land is refused, whatever fromCode it names", () => {
  const next = applyHistorical({ regionControlOps: [{ op: "control", regionId: "physical-1199", fromCode: "x", toCode: "copan" }] });
  assert.equal(next.regionOwnershipOverrides["physical-1199"] || "", "", "the land stays unowned");
  assert.equal(next.regionSovereigntyOverrides?.["physical-1199"], undefined);
  assert.equal(next.regionClaimants?.["physical-1199"], undefined);
  assert.equal(Object.hasOwn(next.polityOverrides, "x"), false, "no polity is founded for the refused op");
  const held = applyHistorical({ regionControlOps: [{ op: "control", regionId: "r1", fromCode: "frankia", toCode: "copan" }] });
  assert.equal(held.regionOwnershipOverrides.r1, "copan", "owned historical land can still be captured");
});

test("a historical contest of unowned land is refused", () => {
  const next = applyHistorical({ regionControlOps: [{ op: "contest", regionId: "physical-1199", fromCode: "x", actorCode: "copan" }] });
  assert.equal(next.regionOwnershipOverrides["physical-1199"] || "", "", "the land stays unowned");
  assert.equal(next.regionClaimants?.["physical-1199"], undefined);
  const owned = applyHistorical({ regionControlOps: [{ op: "contest", regionId: "r1", fromCode: "frankia", actorCode: "copan" }] });
  assert.deepEqual(owned.regionClaimants.r1, ["copan"], "owned historical land can still be contested");
});
