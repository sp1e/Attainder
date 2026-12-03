import test from 'node:test';
import assert from 'node:assert/strict';
import { addGameMonths } from '../gameDates.js';
import { actionHooks, advanceCharacters, createCharacterSystem, normalizeCharacterSystem } from './index.js';
import { hashRoll } from './duels.js';
import { SLANDER_CHANCE, WHISPER_CHANCE, courtGossip } from './gossip.js';
import { imprisonPerson } from './prisoners.js';
import { presentRumors, spreadRumor, validateRumors } from './rumors.js';
import { createSecret, exposeSecret } from './secrets.js';

const NAMAR = 'person-1-0';
const DARA = 'person-1-1';
const BAREK = 'person-2-2';
const SERA = 'person-0-2';
const ARELS = 'family-arel';

const copy = (value) => JSON.parse(JSON.stringify(value));
const base = () => createCharacterSystem({ seed: 321 });
const START = base().date;

function opinionOf(state, fromId, toId, amount) {
  const key = `${fromId}:${toId}`;
  state.relations[key] ??= { fromId, toId, bonds: [], causes: [] };
  state.relations[key].causes.push({ id: `fixture-${++state.sequence}`, amount, label: 'Provvärde', causeId: `fixture-${state.sequence}`, startAt: state.date, expiresAt: null });
}
// Nobody thinks badly enough of anyone to slander, unless a test says so.
function calm(state) {
  const people = Object.values(state.people);
  for (const a of people) for (const b of people) if (a.id !== b.id && a.familyId !== b.familyId) opinionOf(state, a.id, b.id, 60);
  return state;
}
const gossip = (state) => courtGossip(state, actionHooks(state));
// The world's own secrets may be whispered on the same date; these tests look at slander only.
const slanders = (state) => gossip(state).filter((rumor) => rumor.sourceKind === 'slander');
// The first month from the start whose roll for `key(date)` passes (below) or fails (at or above) the chance.
function dateWhere(key, chance, passes) {
  for (let k = 0; k < 600; k++) {
    const date = addGameMonths(START, k);
    if ((hashRoll(key(date)) < chance) === passes) return date;
  }
  throw new Error('No date for this roll.');
}
const at = (state, date) => Object.assign(state, { date });
const whisperKey = (secretId) => (date) => `${secretId}|${date}|whisper`;
const slanderKey = (spreaderId, targetId) => (date) => `${spreaderId}|${targetId}|${date}|slander`;
const SHOWN = ['topic', 'topicLabel', 'subjectId', 'subjectName', 'claimedActorId', 'claimedActorName', 'reliability'];

function whispered(type = 'affair') {
  const state = calm(base());
  const secret = createSecret(state, { type, subjectId: NAMAR, holderIds: [NAMAR], evidence: 'weak' });
  at(state, dateWhere(whisperKey(secret.id), WHISPER_CHANCE, true));
  return { state, secret };
}

test('the court whispers a true rumor about an unexposed affair, shown as a made-up one would be', () => {
  const { state, secret } = whispered();
  const [rumor, ...rest] = gossip(state);
  assert.equal(rest.length, 0);
  assert.deepEqual({ ...rumor, id: undefined }, { id: undefined, date: state.date, topic: 'affair', subjectId: NAMAR, claimedActorId: null, truthful: true, reliability: 'osäker', sourceKind: 'whisper', sourceId: secret.id, heardByFamilyId: '*' });
  validateRumors(state);
  const made = copy(state);
  spreadRumor(made, { topic: 'affair', subjectId: NAMAR, resolutionId: 'resolution-x' });
  const [shownMade, shownTrue] = presentRumors(made, ARELS);
  assert.deepEqual(SHOWN.map((key) => shownTrue[key]), SHOWN.map((key) => shownMade[key]), 'the player cannot tell the whisper from a spread rumor');
});

test('an illegitimate child is whispered as Oäkta börd; other secrets are never whispered', () => {
  const { state } = whispered('illegitimate_child');
  assert.equal(gossip(state)[0].topic, 'illegitimate');
  for (const type of ['murder', 'heresy', 'plot']) {
    const other = whispered(type).state;
    assert.deepEqual(gossip(other), [], type);
  }
});

test('no whisper on a failed roll, about an exposed secret, a dead subject, or twice about one secret', () => {
  const failed = calm(base());
  const secret = createSecret(failed, { type: 'affair', subjectId: NAMAR, holderIds: [NAMAR], evidence: 'weak' });
  at(failed, dateWhere(whisperKey(secret.id), WHISPER_CHANCE, false));
  assert.deepEqual(gossip(failed), []);

  const exposed = whispered();
  exposeSecret(exposed.state, exposed.secret.id);
  assert.deepEqual(gossip(exposed.state), []);

  const dead = whispered();
  dead.state.people[NAMAR].diedAt = dead.state.date;
  assert.deepEqual(gossip(dead.state), []);

  const twice = whispered();
  assert.equal(gossip(twice.state).length, 1);
  assert.deepEqual(gossip(twice.state), []);
});

function slandered() {
  const state = calm(base());
  opinionOf(state, BAREK, NAMAR, -200);
  at(state, dateWhere(slanderKey(BAREK, NAMAR), SLANDER_CHANCE, true));
  return state;
}

test('the one who thinks worst of someone in another house slanders him with a made-up rumor', () => {
  const state = slandered();
  const [rumor, ...rest] = gossip(state);
  assert.equal(rest.length, 0);
  const topic = hashRoll(`${slanderKey(BAREK, NAMAR)(state.date)}|topic`) < 0.5 ? 'affair' : 'illegitimate';
  assert.deepEqual({ ...rumor, id: undefined }, { id: undefined, date: state.date, topic, subjectId: NAMAR, claimedActorId: null, truthful: false, reliability: 'osäker', sourceKind: 'slander', sourceId: BAREK, heardByFamilyId: '*' });
  validateRumors(state);
});

test('no slander on a failed roll, at an opinion of −10 or above, from the controlled family or from prison', () => {
  const failed = calm(base());
  opinionOf(failed, BAREK, NAMAR, -200);
  at(failed, dateWhere(slanderKey(BAREK, NAMAR), SLANDER_CHANCE, false));
  assert.deepEqual(slanders(failed), []);

  const mild = calm(base());
  opinionOf(mild, BAREK, NAMAR, -70);
  at(mild, dateWhere(slanderKey(BAREK, NAMAR), SLANDER_CHANCE, true));
  assert.deepEqual(slanders(mild), [], 'opinion 60 − 70 = −10 is not low enough');

  const own = calm(base());
  opinionOf(own, SERA, NAMAR, -200);
  at(own, dateWhere(slanderKey(SERA, NAMAR), SLANDER_CHANCE, true));
  assert.deepEqual(slanders(own), [], 'the player spreads rumors by an action');

  const jailed = slandered();
  imprisonPerson(jailed, BAREK, 'family-namar', [], actionHooks(jailed));
  assert.deepEqual(slanders(jailed), []);
});

test('at most one whisper and one slander a year, and no random stream moves', () => {
  const state = calm(base());
  opinionOf(state, BAREK, NAMAR, -200);
  opinionOf(state, BAREK, DARA, -200);
  const one = createSecret(state, { type: 'affair', subjectId: NAMAR, holderIds: [NAMAR], evidence: 'weak' });
  const two = createSecret(state, { type: 'affair', subjectId: DARA, holderIds: [DARA], evidence: 'weak' });
  // A date on which both secrets and the worst pair pass their rolls.
  const passes = (date) => [one, two].every((secret) => hashRoll(whisperKey(secret.id)(date)) < WHISPER_CHANCE) && hashRoll(slanderKey(BAREK, NAMAR)(date)) < SLANDER_CHANCE;
  const date = Array.from({ length: 6000 }, (_, k) => addGameMonths(START, k)).find(passes);
  assert.ok(date, 'a date where all three rolls pass');
  at(state, date);
  const streams = ['rngState', 'actionRngState', 'plotRngState', 'healthRngState', 'lineageRngState'].map((key) => state[key]);
  const rumors = gossip(state);
  assert.equal(rumors.filter((rumor) => rumor.sourceKind === 'slander').length, 1);
  assert.deepEqual(rumors.filter((rumor) => rumor.sourceKind === 'whisper').map((rumor) => rumor.sourceId), [one.id], 'two secrets passed, the first by id is whispered');
  assert.deepEqual(['rngState', 'actionRngState', 'plotRngState', 'healthRngState', 'lineageRngState'].map((key) => state[key]), streams);
});

test('a pair that has slandered steps aside for the next worst pair', () => {
  const state = slandered();
  opinionOf(state, BAREK, DARA, -150);
  assert.equal(slanders(state)[0].subjectId, NAMAR);
  at(state, dateWhere(slanderKey(BAREK, DARA), SLANDER_CHANCE, true));
  assert.deepEqual(slanders(state).map((rumor) => rumor.subjectId), [DARA]);
});

test('a save refuses a whisper that is false or off its secret, and a slander that is true or about its spreader', () => {
  const refuse = (state, change) => { const broken = copy(state); change(broken.rumors.at(-1)); assert.throws(() => validateRumors(broken), /Ett rykte/); };
  const { state } = whispered();
  gossip(state);
  refuse(state, (rumor) => { rumor.truthful = false; });
  refuse(state, (rumor) => { rumor.topic = 'illegitimate'; });
  refuse(state, (rumor) => { rumor.subjectId = DARA; });
  refuse(state, (rumor) => { rumor.sourceId = 'secret-999'; });
  refuse(state, (rumor) => { rumor.heardByFamilyId = ARELS; });
  const lies = slandered();
  gossip(lies);
  refuse(lies, (rumor) => { rumor.truthful = true; });
  refuse(lies, (rumor) => { rumor.subjectId = BAREK; });
  refuse(lies, (rumor) => { rumor.sourceId = 'person-404'; });
  refuse(lies, (rumor) => { rumor.claimedActorId = BAREK; });
  refuse(lies, (rumor) => { rumor.topic = 'plot'; });
});

test('the yearly step whispers: over the years an affair reaches the rumors and the save still loads', () => {
  let state = calm(base());
  createSecret(state, { type: 'affair', subjectId: NAMAR, holderIds: [NAMAR], evidence: 'weak' });
  for (let year = 1; year <= 40 && !state.rumors.some((rumor) => rumor.sourceKind === 'whisper'); year += 1) {
    const result = advanceCharacters(state, addGameMonths(START, 12 * year));
    assert.equal(result.ok, true, result.error);
    state = result.state;
  }
  assert.ok(state.rumors.some((rumor) => rumor.sourceKind === 'whisper' && rumor.truthful), 'a whisper within forty years');
  assert.doesNotThrow(() => normalizeCharacterSystem(copy(state)));
});
