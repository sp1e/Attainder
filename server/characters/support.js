import { compareGameDates } from '../gameDates.js';
import { claimSupportPenalty } from './governance.js';
import { getPersonalOpinion } from './ledger.js';
import { realmExecutive, rulerOf } from './representation.js';

// Family support: how far a house works with the crown, from 0 to 100, and the religious support behind it. Reads only and draws nothing.
// The merit law in succession.js adds a tenth of a candidate's family support, so `excludedIds` leaves a departing person's
// offices, sanctuary and lawful claim out of the sum. governance.js and representation.js reach succession.js, which imports
// this module: read their exports inside functions only (CONTRACT.md).

const values = (map) => Object.values(map || {});
const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
const rounded = (value) => { const number = Math.round(value * 100) / 100; return number === 0 ? 0 : number; };

export function religiousSupport(state, id, excludedIds = []) { const exercisingId = realmExecutive(state)?.id; const treaty = state.projects.some((p) => p.kind === 'sanctuary' && p.status === 'active' && !excludedIds.includes(p.ownerId) && p.ownerId === exercisingId && compareGameDates(p.dueAt, state.date) > 0); return clamp((state.religions[id]?.support || 50) + (treaty ? 15 : 0)); }
export function familySupport(state, family, excludedIds = []) { const leader = rulerOf(state); if (!leader) return 30; const head = state.people[family.headId]; const seats = values(state.offices).filter((o) => !excludedIds.includes(o.holderId) && state.people[o.holderId]?.familyId === family.id && o.id !== 'ruler').length; const religious = religiousSupport(state, family.religionId, excludedIds); return clamp(40 + family.grievance + getPersonalOpinion(state, head?.id, leader.id) * 0.3 + seats * 6 + (religious - 50) * 0.2 + (family.id === leader.familyId ? 10 : 0) + claimSupportPenalty(state, family.id, excludedIds)); }
export function familySupportReasons(state, family) {
  const leader = rulerOf(state); if (!leader) return [{ label: 'Interregnum', value: 30 }];
  const seats = values(state.offices).filter((o) => o.id !== 'ruler' && state.people[o.holderId]?.familyId === family.id).length;
  return [{ label: 'Grundläggande samarbete', value: 40 }, { label: 'Familjens intressen och oförrätter', value: rounded(family.grievance) }, { label: 'Familjeledningens personliga åsikt', value: rounded(getPersonalOpinion(state, family.headId, leader.id) * 0.3) }, { label: 'Ämbetsrepresentation', value: seats * 6 }, { label: 'Religiöst stöd', value: rounded((religiousSupport(state, family.religionId) - 50) * 0.2) }, { label: 'Familjen innehar tronen', value: family.id === leader.familyId ? 10 : 0 }, { label: 'Ett rättsligt tronanspråk förbigås', value: claimSupportPenalty(state, family.id) }];
}
