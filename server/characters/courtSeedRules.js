/*! Attainder engine court rules. AGPL-3.0-or-later (see LICENSE). */
// The one check for "a court the engine can seed". Pure ESM, no I/O. The package validator
// (courtValidation.js) and the campaign seed (scenarioSeed.js) both ask it, so the start card
// never offers a court the engine refuses. It returns reason codes and throws nothing.
import { ARCHETYPES, TRAITS, SKILL_LABELS, SUCCESSION_LAWS, POLITY_KINDS } from './content.js';

// defence in depth against prototype keys used as ids.
export const RESERVED_IDS = Object.freeze(['__proto__','constructor','prototype']);
export const ENGINE_OFFICE_IDS = Object.freeze(['ruler','general','chancellor','priest','spymaster']);
export const safeId = x => typeof x === 'string' && /^[a-zA-Z0-9_:.-]{1,160}$/.test(x) && !RESERVED_IDS.includes(x);
// An absent kind reads as a state, so packages written before polity kinds keep validating.
export const validPolityKind = p => p.kind === undefined || POLITY_KINDS.includes(p.kind);
export const playablePolityKind = p => validPolityKind(p) && p.kind !== 'non-state';

/** Reason codes, in the order the rules are checked. */
export const COURT_FAILURES = Object.freeze({
  id: 'unsafeId', reservedPersonId: 'reservedPersonId', person: 'invalidPerson',
  parentCycle: 'parentCycle', office: 'unsupportedOffice', law: 'unsupportedSuccessionLaw',
});
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = x => Array.isArray(x) ? x : [];
const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const validMechanics = m => m === undefined || (record(m) && known(ARCHETYPES, m.archetype)
  && Array.isArray(m.traits) && m.traits.length > 0 && m.traits.every(t => known(TRAITS, t))
  && Object.keys(SKILL_LABELS).every(k => Number.isFinite(m.skills?.[k]) && m.skills[k] >= 0));
const validPerson = p => typeof p.name === 'string' && p.name.trim().length > 0
  && (p.sex === undefined || ['female', 'male'].includes(p.sex)) && validMechanics(p.mechanics);
// A parent id that names nobody is the package validator's business, not a cycle.
function acyclicParents(people) {
  const done = new Set(), path = new Set();
  const visit = id => {
    if (path.has(id)) return false;
    if (done.has(id) || !people.has(id)) return true;
    path.add(id);
    const ok = list(people.get(id).legalParentIds).every(visit);
    path.delete(id); done.add(id);
    return ok;
  };
  return [...people.keys()].every(visit);
}

/**
 * The reasons an authored court cannot be seeded: the id format of every entry (and of the
 * governor office each city opens), the person-<number> ids the runtime allocator owns, parent
 * cycles, offices outside ENGINE_OFFICE_IDS and a succession law outside SUCCESSION_LAWS (null
 * counts as a present value). An empty list means the engine can seed the court.
 */
export function engineCourtFailures(court) {
  const failures = [];
  const people = list(court?.people);
  const idsOk = ['people', 'families', 'religions', 'offices', 'cities'].every(k => list(court?.[k]).every(e => safeId(e?.id)))
    // seedCourt opens one governor office per city under the id governor:<city id>.
    && list(court?.cities).every(c => safeId(`governor:${c?.id}`));
  if (!idsOk) failures.push(COURT_FAILURES.id);
  // The runtime allocator owns person-<number>; a later birth would overwrite such an authored person.
  if (people.some(p => /^person-\d+$/.test(p?.id))) failures.push(COURT_FAILURES.reservedPersonId);
  if (!people.every(p => record(p) && validPerson(p))) failures.push(COURT_FAILURES.person);
  if (!acyclicParents(new Map(people.filter(record).map(p => [p.id, p])))) failures.push(COURT_FAILURES.parentCycle);
  if (!list(court?.offices).every(o => ENGINE_OFFICE_IDS.includes(o?.id))) failures.push(COURT_FAILURES.office);
  if (court?.successionLaw !== undefined && !SUCCESSION_LAWS.includes(court.successionLaw)) failures.push(COURT_FAILURES.law);
  return failures;
}
