import { getCharacterAge } from './characterCapacity.js';
import { getPersonalOpinion } from './ledger.js';
import { activeRepresentative, canRule, controlledFamily, householdRepresentative, realmExecutive, stressFor } from './representation.js';
import { resolveStoryType } from './storyTypes.js';

// The context of the story registry (storyTypes.js): the one object each row's choices, resolve, refresh and closedReason receive.
// It holds the engine's transitions as keys of its own (`kill`, `crown`, `assignOffice`, `militaryReadiness` and `councilService`
// from actionHooks in index.js), `automatic`, which marks a choice the engine makes for the player, `storyContext(eventType)` and
// `chainContext()`, the contexts of directed stories and chains, and `resolve(story, choiceId)`, which settles a directed story past
// its due date. A row that hands a story to court.js, crimes.js or npcPlots.js passes the context where those modules take the hooks.
// The transitions are rules of index.js, so index.js passes them in with actionHooks(state), and so do the registry's tests.
// This module imports the registry, which imports storyDirector.js and eventChains.js, so neither may import it back: the director
// gets `resolve` as a callback. It belongs to no import group (CONTRACT.md).

/** The context of a directed story (storyDirector.js). With no event type it is the active representative's and can build one per type. */
export function storyContext(state, eventType = null) {
  const actor = eventType == null ? activeRepresentative(state) : ['governor_audit', 'veteran_petition'].includes(eventType) ? realmExecutive(state) : householdRepresentative(state);
  return { actor, family: controlledFamily(state), canRule: canRule(state), age: (person) => getCharacterAge(person, state.date), stress: (tag) => stressFor(actor, tag),
    ...(eventType == null ? { forEvent: (type) => storyContext(state, type) } : {}) };
}

/** The context of an event chain (eventChains.js). */
export function chainContext(state) {
  return { opinion: (from, to) => getPersonalOpinion(state, from, to),
    related: (a, b) => [state.relations[`${a}:${b}`], state.relations[`${b}:${a}`]].some((r) => r && (r.bonds.length || r.causes.length)),
    forScope: (scope) => { const actor = scope === 'public' ? realmExecutive(state) : householdRepresentative(state);
      return { actor, family: controlledFamily(state), canRule: canRule(state), stress: (tag) => stressFor(actor, tag) }; } };
}

/** The registry's context. `hooks` is actionHooks(state). */
export function storyTypeContext(state, hooks, events = [], automatic = false) {
  return { ...hooks, automatic, storyContext: (eventType) => storyContext(state, eventType), chainContext: () => chainContext(state),
    resolve: (story, choiceId) => resolveStory(state, hooks, story, choiceId, events, true) };
}

/** Settles an open story through its registry row. */
export function resolveStory(state, hooks, story, choiceId, events, automatic = false) {
  if (story.status !== 'open') throw new Error('Frågan är redan avgjord.');
  resolveStoryType(state, story, choiceId, events, storyTypeContext(state, hooks, events, automatic));
}
