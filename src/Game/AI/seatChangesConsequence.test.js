// An event that takes a seat-marker realm's seat (impacts.seatChanges) changes the map as much as a region
// transfer, so every list of hard impact keys counts it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { candidatesWorthJudging } from "./nativeTimelineCurator.js";
import { deriveWorldTrajectoryValue } from "./nativeWorldIntegrity.js";

const SEAT_TAKEN = { seatChanges: [{ settlementId: "copan-site", status: "lost" }] };
const meeting = (impacts) => ({ id: "meeting", date: "0801-03-01", title: "Envoys convene at Copán",
  description: "Delegations meet to review tribute and discuss a timetable for further talks.", importance: "medium", impacts });

test("the curator never judges away an event whose only impact takes a seat", () => {
  assert.deepEqual(candidatesWorthJudging({ events: [meeting({})], priorEvents: [] }), [0], "the same event without it is judged");
  assert.deepEqual(candidatesWorthJudging({ events: [meeting(SEAT_TAKEN)], priorEvents: [] }), []);
});

test("world integrity counts a taken seat as a hard impact", () => {
  const quiet = { title: "Messengers reach the coast", description: "Word travels south." };
  assert.equal(deriveWorldTrajectoryValue({ ...quiet, impacts: {} }), 1);
  assert.equal(deriveWorldTrajectoryValue({ ...quiet, impacts: SEAT_TAKEN }), 3);
});

test("an event whose only impact takes a seat stands on a consequence of its own", () => {
  const source = readFileSync(new URL("./gameplay.js", import.meta.url), "utf8");
  const list = source.match(/const OWN_CONSEQUENCE_IMPACTS = \[([^\]]*)\]/)?.[1] ?? "";
  assert.match(list, /"seatChanges"/);
});
