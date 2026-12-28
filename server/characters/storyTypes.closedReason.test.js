import test from "node:test";
import assert from "node:assert/strict";
import { actionHooks, createCharacterSystem } from "./index.js";
import { storyTypeContext } from "./storyTypeContext.js";
import { STORY_TYPES, refreshStoryTypes } from "./storyTypes.js";

// Each registry row's `closedReason` (server/characters/storyTypes.js): today's reason for one story that falls, '' for one that
// stays, and the same reason written by the row's refresh pass, so that the field and the pass cannot drift apart.
// The state: a realm campaign under the Arel family. person-0-0 rules and is the person the player acts through; person-0-1 and
// person-0-2 are Arel adults, person-1-0 and person-1-2 Namar adults, and Hadara is an Arel city.
const START = "-0300-01-01";
const LATER = "-0299-01-01";
const fresh = () => createCharacterSystem({ date: START, seed: 17, mode: "realm", familyId: "family-arel" });
const kill = (state, ...ids) => { for (const id of ids) state.people[id].diedAt = START; };
const story = (state, type, fields = {}) => {
  const added = { id: "story-pinned", type, title: "Prov", description: "Prov", actorId: "person-1-2", targetId: "person-0-0", familyId: "family-namar",
    createdAt: START, dueAt: LATER, status: "open", knownBy: "public", ...fields };
  state.stories.push(added);
  return added;
};
const chainStep = (state, fields) => {
  state.eventChains.records.push({ id: "chain-pinned", templateId: "pinned", status: "open", ownerFamilyId: "family-arel", roles: {}, roleFamilies: {}, refs: {},
    stepIds: ["story-pinned"], nextAt: null, nextStageId: null });
  return story(state, "event_chain", { chainId: "chain-pinned", actorId: "person-0-2", familyId: "family-arel", ...fields });
};
const directed = (state) => story(state, "character_event", { eventType: "returned_favor", actorId: "person-0-2", familyId: "family-arel", playerFamilyId: "family-arel" });
const held = (state, personId) => state.prisoners.push({ id: "prisoner-90", personId, captorFamilyId: "family-arel", since: START, ransom: 40, status: "held", closedAt: null, reason: null });
const demand = (state) => { state.familyDemands.push({ id: "demand-pinned", familyId: "family-namar", kind: "city", targetId: "hadara", status: "open" }); return { actorId: "person-1-0", demandId: "demand-pinned" }; };
const SAFRA = ["person-3-0", "person-3-1", "person-3-2", "person-3-3", "person-3-4", "person-3-5"];
const OWN = { actorId: "person-0-0", familyId: "family-arel" };
const promise = (type) => ({
  closes: (state) => { kill(state, ...SAFRA); return story(state, type, { familyId: "family-safra", officeId: "governor-1" }); },
  reason: "Familjen saknar en giltig företrädare.",
  stays: (state) => story(state, type, { officeId: "governor-1" }),
});

// `closes(state)` adds a story that falls now and `reason` is the text it falls with; `stays(state)` adds one that stays.
const CASES = Object.freeze({
  event_chain: { closes: (state) => chainStep(state, { dueAt: START }), reason: "Svarstiden löpte ut. Inget val eller någon betalning gjordes.", stays: (state) => chainStep(state, {}) },
  character_event: { closes: (state) => { kill(state, "person-0-2"); return directed(state); }, reason: "Den berörda personen har avlidit.", stays: directed },
  health_care: {
    closes: (state) => { kill(state, "person-0-2"); return story(state, "health_care", { actorId: "person-0-2", familyId: "family-arel", conditionId: "condition-pinned" }); },
    reason: "Detta vårdbeslut är inte längre giltigt för ditt hushåll.",
    stays: (state) => {
      state.people["person-0-2"].healthConditions = [{ id: "condition-pinned", stage: "active", treatment: null }];
      return story(state, "health_care", { actorId: "person-0-2", familyId: "family-arel", conditionId: "condition-pinned" });
    },
  },
  office_promise: promise("office_promise"),
  promise_due: promise("promise_due"),
  legacy_claim: promise("legacy_claim"),
  stress_crisis: { closes: (state) => { kill(state, "person-1-2"); return story(state, "stress_crisis"); }, reason: "Personens liv har avslutats.", stays: (state) => story(state, "stress_crisis") },
  coup: { closes: (state) => { kill(state, "person-1-2"); return story(state, "coup"); }, reason: "Utmanaren har avlidit; familjens maktbas består.", stays: (state) => story(state, "coup") },
  punish_crime: { closes: (state) => story(state, "punish_crime", { dueAt: START }), reason: "Ärendet förföll utan dom.", stays: (state) => story(state, "punish_crime") },
  ransom_offer: { closes: (state) => story(state, "ransom_offer"), reason: "Fången sitter inte längre fängslad; erbjudandet förföll.", stays: (state) => { held(state, "person-1-2"); return story(state, "ransom_offer"); } },
  plot_uncovered: { closes: (state) => { kill(state, "person-1-2"); return story(state, "plot_uncovered"); }, reason: "Komplottmakaren har avlidit; ärendet faller.", stays: (state) => story(state, "plot_uncovered") },
  stress_breakdown: { closes: (state) => { kill(state, "person-0-2"); return story(state, "stress_breakdown", { actorId: "person-0-2", familyId: "family-arel" }); }, reason: "Personens liv har avslutats.", stays: (state) => story(state, "stress_breakdown", OWN) },
  deathbed: { closes: (state) => { kill(state, "person-0-2"); return story(state, "deathbed", { actorId: "person-0-2", familyId: "family-arel" }); }, reason: "Personens liv har avslutats.", stays: (state) => story(state, "deathbed", OWN) },
  duel_challenge: {
    closes: (state) => { kill(state, "person-0-2"); return story(state, "duel_challenge", { ...OWN, heirId: "person-0-2", rivalId: "person-1-2" }); },
    reason: "En av duellanterna kan inte längre strida.",
    stays: (state) => story(state, "duel_challenge", { ...OWN, heirId: "person-0-2", rivalId: "person-1-2" }),
  },
  decision_echo: {
    closes: (state) => { kill(state, "person-0-2"); return story(state, "decision_echo", { ...OWN, carrierId: "person-0-2" }); },
    reason: "Den som bar minnet kan inte längre föra det vidare.",
    stays: (state) => story(state, "decision_echo", { ...OWN, carrierId: "person-0-2" }),
  },
  plague_outbreak: { closes: (state) => story(state, "plague_outbreak", { actorId: "person-0-0" }), reason: "Familjen styrs inte längre av spelaren.", stays: (state) => story(state, "plague_outbreak", OWN) },
  call_to_arms: {
    closes: (state) => { state.foreignRealms = []; return story(state, "call_to_arms", { ...OWN, realmId: "realm-pinned" }); },
    reason: "Alliansen finns inte längre.",
    stays: (state) => { state.foreignRealms = [{ id: "realm-pinned", alliance: { since: START } }]; return story(state, "call_to_arms", { ...OWN, realmId: "realm-pinned" }); },
  },
  holy_war_call: {
    closes: (state) => { state.foreignRealms = []; return story(state, "holy_war_call", { ...OWN, realmId: "realm-pinned", callerId: "person-0-1" }); },
    reason: "Målet för det heliga kriget finns inte längre.",
    stays: (state) => {
      state.foreignRealms = [{ id: "realm-pinned", distanceKm: 0, alliance: null, claim: null, war: null, lands: 0 }];
      return story(state, "holy_war_call", { ...OWN, realmId: "realm-pinned", callerId: "person-0-1" });
    },
  },
  faction_ultimatum: {
    closes: (state) => { state.factions.push({ id: "faction-pinned", status: "closed", outcome: "dissolved", memberIds: [], knownMemberIds: [] }); return story(state, "faction_ultimatum", { actorId: "person-1-0", factionId: "faction-pinned" }); },
    reason: "Faktionen har fallit samman, och ultimatumet faller med den.",
    stays: (state) => { state.factions.push({ id: "faction-pinned", status: "ultimatum", memberIds: ["person-1-0"], knownMemberIds: [] }); return story(state, "faction_ultimatum", { actorId: "person-1-0", factionId: "faction-pinned" }); },
  },
  family_demand: {
    closes: (state) => { const fields = demand(state); kill(state, "person-1-0"); return story(state, "family_demand", fields); },
    reason: "Huvudmannen lever inte längre, och kravet faller.",
    stays: (state) => story(state, "family_demand", demand(state)),
  },
});

// The context the engine gives a row, with the two keys the cases pass adds; in this state the ruler and both representatives are person-0-0.
const reasonOf = (state, added) => STORY_TYPES[added.type].closedReason(state, added, { ...storyTypeContext(state, actionHooks(state)), empowered: new Set(["person-0-0"]), ownFamilyId: "family-arel" });

test("every story type that can fall has a pinned closing case, and discovery is the one that cannot", () => {
  assert.deepEqual([...Object.keys(CASES), "discovery"].sort(), Object.keys(STORY_TYPES).sort());
});

for (const [type, pin] of Object.entries(CASES)) {
  test(`${type}: closedReason gives today's reason for a story that falls, '' for one that stays, and its pass closes with the same reason`, () => {
    const staying = fresh();
    assert.equal(reasonOf(staying, pin.stays(staying)), "");
    const falling = fresh(), added = pin.closes(falling);
    assert.equal(reasonOf(falling, added), pin.reason);
    refreshStoryTypes(falling, [], storyTypeContext(falling, actionHooks(falling)));
    assert.equal(added.status, "closed");
    assert.equal(added.resolution, pin.reason);
  });
}

test("discovery: closedReason keeps the story whether its actor lives or not", () => {
  const state = fresh(), added = story(state, "discovery");
  assert.equal(reasonOf(state, added), "");
  kill(state, "person-1-2");
  assert.equal(reasonOf(state, added), "");
});
