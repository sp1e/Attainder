import { isMarried } from './marriage.js';

// Two kinship queries over state.people. Neither writes to the state.

/** Spouse, parent, child, sibling or the same family, by id. Relatives by marriage count through the spouse bond only. Nobody is their own kin. */
export function related(state, aId, bId) {
  const a = state.people[aId], b = state.people[bId];
  if (!a || !b || a.id === b.id) return false;
  const parents = (person) => [...person.legalParentIds, ...person.biologicalParentIds];
  return a.familyId === b.familyId || isMarried(a, b) || parents(a).includes(b.id) || parents(b).includes(a.id) || parents(a).some((id) => parents(b).includes(id));
}

/** By person: one is a parent or grandparent of the other, or they share a parent or grandparent. Two of one house count as close when either has no legal parents. */
export function closeKin(state, a, b) { if (a.familyId === b.familyId && (a.legalParentIds.length === 0 || b.legalParentIds.length === 0)) return true; const ancestors = (person) => new Set([...person.biologicalParentIds, ...person.legalParentIds, ...person.biologicalParentIds.flatMap((id) => state.people[id]?.biologicalParentIds || [])]); const aa = ancestors(a); const bb = ancestors(b); return aa.has(b.id) || bb.has(a.id) || [...aa].some((id) => bb.has(id)); }
