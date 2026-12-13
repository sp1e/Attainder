import { addGameMonths, compareGameDates } from '../gameDates.js';
import { OPINION_BASE_LABELS_SV } from './content.js';

// The ledger: what happened and who remembers it. The public event log (state.log), the Minne (state.memories),
// the opinion causes and bonds between two people (state.relations) and the open stories (state.stories).
// Every write takes its id from state.sequence, so the order of writes is part of the save.

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
const nextId = (state, prefix) => `${prefix}-${++state.sequence}`;
const current = (state, cause) => !cause.expiresAt || compareGameDates(cause.expiresAt, state.date) > 0;

/** Appends one public entry to the log and to `events`, and returns it. Falsy participants are dropped. */
export function logEvent(state, events, type, title, description, participants = [], extra = {}) { const event = { id: nextId(state, 'event'), date: state.date, type, title, description, participants: participants.filter(Boolean), public: true, ...extra }; state.log.push(event); events.push(event); return event; }

/** Writes a Minne. `familyIds` names the houses of the participants unless `options` sets it; `knownBy` is 'public' or a list of person ids. */
export function remember(state, type, title, participants, options = {}) { const item = { id: nextId(state, 'memory'), date: state.date, type, title, participants: participants.filter(Boolean), causeId: options.causeId || null, knownBy: options.knownBy || 'public', familyIds: [...new Set(participants.map((id) => state.people[id]?.familyId).filter(Boolean))], ...options }; state.memories.push(item); return item; }

/** The directed relation from one person to another, created empty on first use. */
export function relation(state, fromId, toId) { const key = `${fromId}:${toId}`; if (!state.relations[key]) state.relations[key] = { fromId, toId, bonds: [], causes: [] }; return state.relations[key]; }

/** Adds one opinion cause, once per causeId. Nobody holds an opinion cause about themselves. `years` 0 or null never expires. */
export function opinionCause(state, fromId, toId, amount, label, causeId, years = 10) { if (!fromId || !toId || fromId === toId) return; const rel = relation(state, fromId, toId); if (rel.causes.some((c) => c.causeId === causeId)) return; rel.causes.push({ id: nextId(state, 'opinion'), amount, label, causeId, startAt: state.date, expiresAt: years ? addGameMonths(state.date, years * 12) : null }); }

/** What one person thinks of another, -100..100: the current causes plus 8 within one house. Everyone thinks 100 of themselves. */
export function getPersonalOpinion(state, fromId, toId) { if (fromId === toId) return 100; const rel = state.relations[`${fromId}:${toId}`]; const base = state.people[fromId]?.familyId === state.people[toId]?.familyId ? 8 : 0; return clamp(base + (rel?.causes || []).filter((c) => current(state, c)).reduce((sum, c) => sum + c.amount, 0), -100, 100); }

/** The rows behind getPersonalOpinion, for the presentation and the conversation brief. */
export function opinionReasons(state, fromId, toId) {
  if (fromId === toId) return [{ label: OPINION_BASE_LABELS_SV.self, value: 100 }];
  const items = state.people[fromId]?.familyId === state.people[toId]?.familyId ? [{ label: OPINION_BASE_LABELS_SV.sharedFamily, value: 8 }] : [];
  const causes = state.relations[fromId + ':' + toId]?.causes || [];
  return [...items, ...causes.filter((c) => current(state, c)).map((c) => ({ label: c.label, value: c.amount, causeId: c.causeId, expiresAt: c.expiresAt }))];
}

/** Binds two people both ways with one bond kind, once. */
export function addBond(state, a, b, kind) { for (const [from, to] of [[a, b], [b, a]]) { const rel = relation(state, from, to); if (!rel.bonds.includes(kind)) rel.bonds.push(kind); } }

/** Opens a story with a fresh id and returns it. */
export function openStory(state, story) { const item = { ...story, id: nextId(state, 'story'), status: 'open' }; state.stories.push(item); return item; }
