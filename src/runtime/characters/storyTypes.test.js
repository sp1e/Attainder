import test from "node:test";
import assert from "node:assert/strict";
import { STORY_TYPES, storyLapseDates, storyStopsAdvance, storyTypeOf } from "./storyTypes.js";
import { storyStopsAdvance as engineStopsAdvance } from "./index.js";
import { COURT_STORY_TYPES } from "./court.js";

// The story registry (server/characters/storyTypes.js): one row per story type. The behaviour of each row against a running
// campaign is pinned in src/runtime/characterWorld.storyStops.test.js; these tests pin the rows themselves.
const FIELDS = ["choices", "resolve", "refresh", "closedReason", "lapsesAtDue", "stopsAdvance", "closesWithRealm", "staleChoices"];
const STALE = ["observe", "watch", "rest", "keep", "break", "resist", "refuse"];
const CARE_STALE = ["observe", "watch", "keep", "break", "resist", "refuse"];
const COURT = ["stress_breakdown", "family_demand", "faction_ultimatum", "deathbed", "duel_challenge", "decision_echo", "plague_outbreak", "call_to_arms", "holy_war_call"];
const ROWS = Object.freeze({
  character_event: { stop: "character-story", lapse: "open", realm: false, stale: STALE },
  event_chain: { stop: "character-story", lapse: "open", realm: false, stale: null },
  health_care: { stop: "health-care", lapse: null, realm: false, stale: CARE_STALE },
  office_promise: { stop: null, lapse: "waiting", realm: true, stale: STALE },
  promise_due: { stop: null, lapse: "waiting", realm: true, stale: STALE },
  legacy_claim: { stop: null, lapse: "waiting", realm: true, stale: STALE },
  stress_crisis: { stop: null, lapse: null, realm: false, stale: STALE },
  coup: { stop: null, lapse: null, realm: true, stale: STALE },
  discovery: { stop: null, lapse: null, realm: false, stale: STALE },
  punish_crime: { stop: null, lapse: "open", realm: false, stale: STALE },
  ransom_offer: { stop: null, lapse: "open", realm: false, stale: STALE },
  plot_uncovered: { stop: null, lapse: "open", realm: false, stale: STALE },
  ...Object.fromEntries(COURT.map((type) => [type, { stop: "character-story", lapse: "open", realm: true, stale: STALE }])),
});

test("the registry has a frozen row with every field for each of the 21 story types", () => {
  assert.deepEqual(Object.keys(STORY_TYPES).sort(), Object.keys(ROWS).sort());
  assert.ok(Object.isFrozen(STORY_TYPES));
  for (const [type, row] of Object.entries(STORY_TYPES)) {
    assert.ok(Object.isFrozen(row), type);
    for (const field of FIELDS) assert.ok(Object.hasOwn(row, field), `${type} lacks ${field}`);
    for (const field of ["choices", "resolve", "refresh", "closedReason"]) assert.equal(typeof row[field], "function", `${type}.${field}`);
    assert.ok([null, "open", "waiting"].includes(row.lapsesAtDue), type);
    assert.ok([null, "character-story", "health-care"].includes(row.stopsAdvance), type);
    assert.equal(typeof row.closesWithRealm, "boolean", type);
    assert.ok(row.staleChoices === null || (Array.isArray(row.staleChoices) && Object.isFrozen(row.staleChoices)), type);
  }
});

test("every court story type has its row in the registry", () => {
  assert.deepEqual([...COURT_STORY_TYPES].sort(), [...COURT].sort());
  for (const type of COURT_STORY_TYPES) assert.ok(Object.hasOwn(STORY_TYPES, type), type);
});

test("a story of an unknown type can only be acknowledged, and stops no advance, lapses never and outlives the realm", () => {
  for (const type of ["retired_type", "constructor", "__proto__", undefined]) {
    const row = storyTypeOf({ type });
    assert.equal(storyStopsAdvance({ type, status: "open" }), null);
    assert.equal(row.lapsesAtDue, null);
    assert.equal(row.closesWithRealm, false);
    assert.deepEqual(row.choices({}, { type }, {}).map((choice) => choice.id), ["acknowledge"]);
  }
});

test("the due dates that are calendar steps are those of stories in the status their row lapses in", () => {
  const stories = Object.keys(ROWS).flatMap((type, index) => ["open", "waiting", "resolved"].map((status, offset) =>
    ({ id: `story-${index}-${offset}`, type, status, dueAt: `${type}:${status}` })));
  const expected = stories.filter((story) => ROWS[story.type].lapse === story.status).map((story) => story.dueAt);
  assert.deepEqual(storyLapseDates({ stories: [...stories, { id: "story-x", type: "retired_type", status: "open", dueAt: "x" }] }), expected);
});

for (const [type, pin] of Object.entries(ROWS)) {
  test(`${type}: ${pin.stop ? `stops an advance as ${pin.stop}` : "stops no advance"}, ${pin.lapse ? `lapses at its due date while ${pin.lapse}` : "never lapses at its due date"}`, () => {
    const row = STORY_TYPES[type];
    assert.equal(row.stopsAdvance, pin.stop);
    assert.equal(storyStopsAdvance({ type, status: "open" }), pin.stop);
    assert.equal(engineStopsAdvance({ type, status: "resolved" }), pin.stop, "the engine query answers for the type, whatever the status");
    assert.equal(row.lapsesAtDue, pin.lapse);
    assert.equal(row.closesWithRealm, pin.realm);
    assert.deepEqual(row.staleChoices, pin.stale);
  });
}
