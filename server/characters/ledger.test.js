import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacterSystem } from './index.js';
import { addBond, getPersonalOpinion, logEvent, openStory, opinionCause, opinionReasons, remember } from './ledger.js';

// Seed 321: person-0-0 and person-0-2 are both of house Arel; person-1-2 is of house Namar.
const RULER = 'person-0-0';
const KIN = 'person-0-2';
const STRANGER = 'person-1-2';

const fresh = () => createCharacterSystem({ seed: 321 });

test('logEvent appends one public entry to the log and to the events', () => {
  const state = fresh(), events = [], sequence = state.sequence;
  const event = logEvent(state, events, 'appointment', 'Titel', 'Beskrivning', [RULER, null, STRANGER], { extra: 1 });
  assert.deepEqual(event, { id: `event-${sequence + 1}`, date: state.date, type: 'appointment', title: 'Titel', description: 'Beskrivning', participants: [RULER, STRANGER], public: true, extra: 1 });
  assert.equal(state.log.at(-1), event);
  assert.deepEqual(events, [event]);
});

test('remember writes a Minne with its houses and defaults', () => {
  const state = fresh(), sequence = state.sequence;
  const item = remember(state, 'feast', 'Gästabud', [RULER, KIN, STRANGER, undefined]);
  assert.deepEqual(item, { id: `memory-${sequence + 1}`, date: state.date, type: 'feast', title: 'Gästabud', participants: [RULER, KIN, STRANGER], causeId: null, knownBy: 'public', familyIds: ['family-arel', 'family-namar'] });
  assert.equal(state.memories.at(-1), item);
  assert.equal(remember(state, 'secret', 'Hemlighet', [KIN], { knownBy: [KIN], causeId: item.id }).knownBy[0], KIN);
});

test('opinion causes add up once per cause and expire', () => {
  const state = fresh();
  const base = getPersonalOpinion(state, STRANGER, RULER);
  opinionCause(state, STRANGER, RULER, -20, 'Förolämpning', 'cause-a', 1);
  opinionCause(state, STRANGER, RULER, -20, 'Förolämpning', 'cause-a', 1);
  opinionCause(state, STRANGER, STRANGER, 50, 'Självgodhet', 'cause-b');
  assert.equal(getPersonalOpinion(state, STRANGER, RULER), base - 20);
  assert.equal(getPersonalOpinion(state, STRANGER, STRANGER), 100);
  assert.deepEqual(opinionReasons(state, STRANGER, RULER).map(({ label, value }) => [label, value]), [['Förolämpning', -20]]);
  assert.deepEqual(opinionReasons(state, KIN, RULER)[0], { label: 'Gemensam familj', value: 8 });
  state.date = state.relations[`${STRANGER}:${RULER}`].causes[0].expiresAt;
  assert.equal(getPersonalOpinion(state, STRANGER, RULER), base);
});

test('addBond binds both ways once, and openStory opens a story with a fresh id', () => {
  const state = fresh(), sequence = state.sequence;
  addBond(state, RULER, STRANGER, 'friend');
  addBond(state, STRANGER, RULER, 'friend');
  assert.deepEqual([state.relations[`${RULER}:${STRANGER}`].bonds, state.relations[`${STRANGER}:${RULER}`].bonds], [['friend'], ['friend']]);
  const story = openStory(state, { type: 'discovery', title: 'Fynd' });
  assert.deepEqual(story, { type: 'discovery', title: 'Fynd', id: `story-${sequence + 1}`, status: 'open' });
  assert.equal(state.stories.at(-1), story);
});
