import { SKILL_LABELS, publicPersonOrigin } from './content.js';

// People the simulation creates without kin: the outsider the electors choose (election.js), a foreign spouse from an
// alliance (alliances.js) and a newcomer at court (renewal.js). Draws nothing.

/** A generated adult with no kin, every skill at `skill`. Writes nothing to state and draws nothing. */
export function generatedAdultRecord(state, { id, name, familyId, bornAt, sex, culture, religionId, archetype, skill }) {
  return {
    id, name, familyId, bornAt, diedAt: null, sex, culture, religionId,
    originLabelSv: 'Genererad person', traits: ['dutiful'], archetype,
    skills: Object.fromEntries(Object.keys(SKILL_LABELS).map((key) => [key, skill])),
    stress: 0, health: 100, wealth: 30, loyalty: 60, fear: 0,
    biologicalParentIds: [], legalParentIds: [], spouseId: null, mentorId: null, education: null,
    goal: { type: 'security', since: state.date, progress: 0 }, lastBirthAt: null, lastDecision: null, cooldowns: {},
    healthConditions: [],
  };
}

/** On a historical state, marks every claim about the person as generated with `noteSv`. A Hadara person is left as it is. */
export function markGeneratedOrigin(state, person, noteSv) {
  if (!state.historicalOrigin) return person;
  person.identityOrigin = 'generated';
  const claim = { status: 'generated', noteSv, sourceIds: [] };
  person.historicalOrigin = publicPersonOrigin({ identityOrigin: 'generated', originLabelSv: person.originLabelSv, claims: { identity: claim, bornAt: claim, kinship: claim, mechanics: claim } });
  return person;
}
