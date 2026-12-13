import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { addGameMonths } from "./gameDates.js";
import { advanceCharacters, applyRealmDissolution, createCharacterSystem, getNextCharacterTransitionDate } from "./characters/index.js";
import { inflictInjury } from "../../server/characters/health.js";

// Review Focus 1 of the engine refactor (plan docs/superpowers/plans/2026-12-12-deepen-modules.md, Task A4): what each story
// type does to the calendar. Does a newly opened story stop a longer advance, and as which interruption? Is its due date a
// calendar step of its own, and in which status? Does it close when the realm dissolves? The answers were recorded at 9cdd6687,
// before the story registry existed, and a change that only moves code keeps them.
//
// No engine path opens a story of every type on demand. characterWorld.js therefore reads the engine through a stand-in here:
// its advanceCharacters adds the story in globalThis.__openStory to the state of the step it returns, so the adapter meets
// that story as one the step opened.
const ENGINE = new URL("./characters/index.js", import.meta.url).href;
const STAND_IN = `export * from ${JSON.stringify(ENGINE)};
import { advanceCharacters as advance } from ${JSON.stringify(ENGINE)};
export function advanceCharacters(...args) {
  const result = advance(...args), story = globalThis.__openStory;
  globalThis.__openStory = null;
  if (story && result.ok) result.state.stories.push({ ...story, createdAt: result.state.date });
  return result;
}`;
registerHooks({ resolve(specifier, context, next) {
  if (String(context.parentURL).endsWith("/runtime/characterWorld.js") && specifier === "./characters/index.js") {
    return { url: `data:text/javascript,${encodeURIComponent(STAND_IN)}`, shortCircuit: true };
  }
  return next(specifier, context);
} });
const { planCharacterAdvance } = await import("./characterWorld.js");

const COURT = ["stress_breakdown", "family_demand", "faction_ultimatum", "deathbed", "duel_challenge", "decision_echo", "plague_outbreak", "call_to_arms", "holy_war_call"];
// `stop`: the interruption a newly opened story gives a longer advance, or null. `lapse`: the status in which the story's due date
// is a calendar step, or null. `realm`: the story closes when the realm dissolves.
const PINS = Object.freeze({
  character_event: { stop: "character-story", lapse: "open", realm: false },
  event_chain: { stop: "character-story", lapse: "open", realm: false },
  health_care: { stop: "health-care", lapse: null, realm: false },
  office_promise: { stop: null, lapse: "waiting", realm: true },
  promise_due: { stop: null, lapse: "waiting", realm: true },
  legacy_claim: { stop: null, lapse: "waiting", realm: true },
  stress_crisis: { stop: null, lapse: null, realm: false },
  coup: { stop: null, lapse: null, realm: true },
  discovery: { stop: null, lapse: null, realm: false },
  punish_crime: { stop: null, lapse: "open", realm: false },
  // A ransom offer stops an advance only through the ransom watch, which the player turns on.
  ransom_offer: { stop: null, lapse: "open", realm: false },
  plot_uncovered: { stop: null, lapse: "open", realm: false },
  ...Object.fromEntries(COURT.map((type) => [type, { stop: "character-story", lapse: "open", realm: true }])),
});

const START = "-0300-01-01";
const DISSOLVED = "Det tidigare rikets offentliga ämbeten har upphört; minnet består.";
// A Namar general facing the Arel ruler: alive, adult, outside the ruler's family and outside prison.
const story = (type, fields) => ({ id: "story-pinned", type, title: "Prov", description: "Prov", actorId: "person-1-2", targetId: "person-0-0",
  familyId: "family-namar", createdAt: START, dueAt: addGameMonths(START, 12), status: "open", knownBy: "public", ...fields });

/** The interruption of a one-month advance that opens a story of `type`, short of the requested six months, or null. */
function stopOf(type, options) {
  globalThis.__openStory = story(type);
  const plan = planCharacterAdvance({ characterSystem: createCharacterSystem({ date: START, seed: 17 }) }, addGameMonths(START, 1),
    { requestedDate: addGameMonths(START, 6), ...options });
  assert.equal(globalThis.__openStory, null, "the advance opened the story");
  return plan.interruption?.type ?? null;
}

/** Whether a story of `type` in `status` makes its due date the next calendar step. */
function stepsAtDue(type, status) {
  const state = createCharacterSystem({ date: START, seed: 17 }), target = addGameMonths(START, 11), due = addGameMonths(START, 2);
  assert.equal(getNextCharacterTransitionDate(state, target), target, "a new campaign has no step of its own before the target");
  state.stories.push(story(type, { status, dueAt: due }));
  return getNextCharacterTransitionDate(state, target) === due;
}

/** Whether the realm's dissolution closes an open story of `type` with its own text. */
function closesWithRealm(type) {
  const state = createCharacterSystem({ date: START, seed: 17 });
  state.stories.push(story(type));
  const result = applyRealmDissolution(state, { id: "dissolution-pinned", reason: "Prov", hostCandidates: [] });
  assert.equal(result.ok, true, result.error);
  return result.state.stories.find((item) => item.id === "story-pinned").resolution === DISSOLVED;
}

test("the pins name every story type the engine opens", () => {
  assert.equal(Object.keys(PINS).length, 21);
});

for (const [type, pin] of Object.entries(PINS)) {
  test(`a new ${type} story ${pin.stop ? `stops a longer advance as ${pin.stop}` : "stops no advance of its own"}`, () => {
    assert.equal(stopOf(type, { pauseForHealthDecisions: true, pauseForCharacterDecisions: true }), pin.stop);
    assert.equal(stopOf(type, { pauseForHealthDecisions: true }), pin.stop === "health-care" ? pin.stop : null, "pauseForHealthDecisions stops only at health care");
    assert.equal(stopOf(type, { pauseForCharacterDecisions: true }), pin.stop === "character-story" ? pin.stop : null, "pauseForCharacterDecisions stops only at a character story");
    assert.equal(stopOf(type, { watches: ["ransom_offer"] }), type === "ransom_offer" ? "watch" : null, "the ransom watch stops at a new ransom offer");
    assert.equal(stopOf(type, {}), null, "an advance without a pause or a watch runs on");
  });

  test(`the due date of ${type} ${pin.lapse ? `is a calendar step while the story is ${pin.lapse}` : "is no calendar step"}`, () => {
    assert.equal(stepsAtDue(type, "open"), pin.lapse === "open", "open");
    assert.equal(stepsAtDue(type, "waiting"), pin.lapse === "waiting", "waiting");
  });

  test(`the realm's dissolution ${pin.realm ? "closes" : "leaves"} an open ${type} story`, () => {
    assert.equal(closesWithRealm(type), pin.realm);
  });
}

// The choice the annual step takes for a story still open two years after it opened, where a bare story of the type reaches
// that step: `defer` first, then the first of the fallback choices the story lists, then its first open choice. A chain step
// never falls back. Health care leaves `rest` out of the fallbacks, so it watches although rest is listed before watch.
const STALE = Object.freeze({ event_chain: null, health_care: "watch", office_promise: "refuse", promise_due: "break", legacy_claim: "break",
  stress_crisis: "rest", coup: "resist", discovery: "keep", punish_crime: "imprison", plot_uncovered: "ignore" });

/** The choice an open story of `type`, opened three years ago, has taken after the next annual step, or null while it stays open. */
function staleChoice(type) {
  const state = createCharacterSystem({ date: START, seed: 17 });
  state.nextAnnualDate = addGameMonths(START, 2);
  // An Arel patient with a live injury keeps the care decision open until the annual step.
  const care = type === "health_care" && { actorId: "person-0-2", familyId: "family-arel",
    conditionId: inflictInjury(state, state.people["person-0-2"], [], { rolls: { severity: 3, scar: 0.9, outcome: 0.9 } }).id };
  state.stories.push(story(type, { createdAt: addGameMonths(START, -36), dueAt: addGameMonths(START, 24), officeId: "governor-1", ...care }));
  const result = advanceCharacters(state, addGameMonths(START, 2), { id: "stale-pinned" });
  assert.equal(result.ok, true, result.error);
  const after = result.state.stories.find((item) => item.id === "story-pinned");
  assert.equal(after.status, STALE[type] ? "resolved" : "open");
  return after.choiceId ?? null;
}

for (const [type, choice] of Object.entries(STALE)) {
  test(`a ${type} story open for two years ${choice ? `falls back to ${choice}` : "stays open"} at the annual step`, () => {
    assert.equal(staleChoice(type), choice);
  });
}
