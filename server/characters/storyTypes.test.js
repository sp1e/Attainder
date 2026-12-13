import test from "node:test";
import assert from "node:assert/strict";
import { REFRESH_PASSES, STORY_TYPES, isPromiseStory, storyLapseDates, storyStopsAdvance, storyTypeOf } from "./storyTypes.js";
import { createCharacterSystem, normalizeCharacterSystem, storyStopsAdvance as engineStopsAdvance } from "./index.js";
import { COURT_STORY_TYPES } from "./court.js";

// The story registry (server/characters/storyTypes.js): one row per story type. The behaviour of each row against a running
// campaign is pinned in src/runtime/characterWorld.storyStops.test.js; these tests pin the rows themselves.
const FIELDS = ["choices", "resolve", "refresh", "closedReason", "lapsesAtDue", "stopsAdvance", "closesWithRealm", "promise", "staleChoices"];
// The refresh passes in the order they run. The court pass runs last: a forced abdication there crowns, and refreshStories reruns them all.
const PASSES = ["refreshChains", "refreshDirected", "refreshCases", "refreshCourt"];
const STALE = ["observe", "watch", "rest", "keep", "break", "resist", "refuse"];
const CARE_STALE = ["observe", "watch", "keep", "break", "resist", "refuse"];
const COURT = ["stress_breakdown", "family_demand", "faction_ultimatum", "deathbed", "duel_challenge", "decision_echo", "plague_outbreak", "call_to_arms", "holy_war_call"];
const ROWS = Object.freeze({
  character_event: { pass: "refreshDirected", stop: "character-story", lapse: "open", realm: false, promise: false, stale: STALE },
  event_chain: { pass: "refreshChains", stop: "character-story", lapse: "open", realm: false, promise: false, stale: null },
  health_care: { pass: "refreshCases", stop: "health-care", lapse: null, realm: false, promise: false, stale: CARE_STALE },
  office_promise: { pass: "refreshCases", stop: null, lapse: "waiting", realm: true, promise: true, stale: STALE },
  promise_due: { pass: "refreshCases", stop: null, lapse: "waiting", realm: true, promise: true, stale: STALE },
  legacy_claim: { pass: "refreshCases", stop: null, lapse: "waiting", realm: true, promise: true, stale: STALE },
  stress_crisis: { pass: "refreshCases", stop: null, lapse: null, realm: false, promise: false, stale: STALE },
  coup: { pass: "refreshCases", stop: null, lapse: null, realm: true, promise: false, stale: STALE },
  discovery: { pass: "refreshCases", stop: null, lapse: null, realm: false, promise: false, stale: STALE },
  punish_crime: { pass: "refreshCases", stop: null, lapse: "open", realm: false, promise: false, stale: STALE },
  ransom_offer: { pass: "refreshCases", stop: null, lapse: "open", realm: false, promise: false, stale: STALE },
  plot_uncovered: { pass: "refreshCases", stop: null, lapse: "open", realm: false, promise: false, stale: STALE },
  ...Object.fromEntries(COURT.map((type) => [type, { pass: "refreshCourt", stop: "character-story", lapse: "open", realm: true, promise: false, stale: STALE }])),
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
    assert.equal(typeof row.promise, "boolean", type);
    assert.ok(row.staleChoices === null || (Array.isArray(row.staleChoices) && Object.isFrozen(row.staleChoices)), type);
  }
});

test("the refresh passes run in a fixed order, the court last, and every row refreshes through one of them", () => {
  assert.ok(Object.isFrozen(REFRESH_PASSES));
  assert.deepEqual(REFRESH_PASSES.map((pass) => pass.name), PASSES);
  for (const [type, row] of Object.entries(STORY_TYPES)) assert.equal(row.refresh.name, ROWS[type].pass, type);
  for (const row of Object.values(STORY_TYPES)) assert.ok(REFRESH_PASSES.includes(row.refresh), "a row's pass is in the list");
  for (const pass of REFRESH_PASSES) assert.ok(Object.values(STORY_TYPES).some((row) => row.refresh === pass), `${pass.name} serves a row`);
  assert.equal(storyTypeOf({ type: "retired_type" }).refresh, null, "no pass touches a story of an unknown type");
});

// Normalization checks the reopening date of a promise and of nothing else. Any other story loads, or is refused for its own
// reasons, the same with a malformed `reopenedAt` as without one. `outcome` gives "loads" or the refusal.
const outcome = (state) => {
  try { normalizeCharacterSystem(structuredClone(state)); return "loads"; } catch (error) { return error.message; }
};
test("only a promise has its reopening date checked when a save loads", () => {
  for (const type of Object.keys(ROWS)) {
    const state = createCharacterSystem({ date: "-0300-01-01", seed: 17, mode: "realm", familyId: "family-arel" });
    const story = { id: "story-pinned", type, title: "Prov", description: "Prov", actorId: "person-1-2", targetId: "person-0-0", familyId: "family-namar",
      officeId: "governor-1", createdAt: "-0301-01-01", dueAt: "-0300-06-01", status: "open", knownBy: "public" };
    const plain = { ...state, stories: [...state.stories, story] }, malformed = { ...state, stories: [...state.stories, { ...story, reopenedAt: "not-a-date" }] };
    assert.equal(isPromiseStory({ type }), ROWS[type].promise, type);
    assert.equal(outcome(malformed), ROWS[type].promise ? "Ämbetsärendets återöppningsdatum är ogiltigt." : outcome(plain), type);
    if (ROWS[type].promise) assert.equal(outcome(plain), "loads", type);
  }
  assert.equal(isPromiseStory({ type: "retired_type" }), false);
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
    assert.equal(row.promise, pin.promise);
    assert.deepEqual(row.staleChoices, pin.stale);
  });
}
