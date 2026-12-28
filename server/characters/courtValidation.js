/*! Attainder historical court validation. AGPL-3.0-or-later (see LICENSE). */
// Pure court boundary shared by the package validator (server/historicalScenarios.js) and the
// campaign seed (scenarioSeed.js). Lives in the engine so the engine never imports from the package side.
import { validateHistoricalStartDate } from '../historicalStarts.js';
import { compareGameDates, parseGameDate, formatGameDate } from '../gameDates.js';
import { validNamePool, validStaffName } from './namePools.js';
import { engineCourtFailures, playablePolityKind, safeId } from './courtSeedRules.js';

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = x => typeof x === 'string' && x.trim().length > 0;
const list = x => Array.isArray(x) ? x : [];
const unique = xs => xs.length === new Set(xs).size;
export const failure = code => ({ ok: false, code, error: 'Det historiska scenariot saknar giltiga källor, kartdata eller hov för den valda starten.' });
const ids = xs => list(xs).map(x => x?.id);
const validIds = xs => Array.isArray(xs) && xs.length > 0 && ids(xs).every(text) && unique(ids(xs));

export function validSources(sources) {
  return record(sources) && Object.keys(sources).length > 0 && Object.values(sources).every(s =>
    record(s) && ['title','institution','url','locator','retrievedAt','license','chronology','uncertainty','review'].every(k => text(s[k]))
    && /^https:\/\//.test(s.url) && /^\d{4}-\d{2}-\d{2}$/.test(s.retrievedAt));
}
export const sourceRefs = (refs, sources, allowEmpty = false) => Array.isArray(refs) && (allowEmpty || refs.length > 0)
  && unique(refs) && refs.every(id => Object.hasOwn(sources, id));
function validClaims(claims, sources) {
  return record(claims) && Object.keys(claims).length > 0 && Object.values(claims).every(c =>
    record(c) && ['sourced','uncertain','generated'].includes(c.status) && text(c.noteSv)
    && sourceRefs(c.sourceIds, sources, c.status === 'generated'));
}
// Biography uses the shared calendar, not the permitted new-campaign year range.
const validBirth = (value,date) => typeof value === 'string' && /^-?\d{1,6}-\d{2}-\d{2}$/.test(value)
  && formatGameDate(parseGameDate(value)) === value && compareGameDates(value,date) <= 0;
// A documented person's family ties read as history, so a generated claim cannot carry them.
const claimedRelation = (p, key) => !p[key].length
  || (Object.hasOwn(p.claims,key) && (p.identityOrigin !== 'documented' || p.claims[key].status !== 'generated'));
const validLabel = p => p.identityOrigin === 'generated' ? p.originLabelSv === 'Genererad person'
  : p.identityOrigin === 'documented' && text(p.originLabelSv) && p.originLabelSv.startsWith('Dokumenterad person');
// A generated person carries the marker in the name as well as in the label.
const generatedName = p => p.identityOrigin !== 'generated' || (typeof p.name === 'string' && p.name.endsWith(' (genererad)'));

// The shared faith traditions a court religion may name (holy-war spec ruling 3); the research brief lists the same ids.
export const FAITH_TRADITIONS = Object.freeze(['christian','islamic','jewish','buddhist','hindu','zoroastrian','chinese-state-cult','norse','egyptian','mesopotamian','mesoamerican','andean','other']);
const validTradition = r => !Object.hasOwn(r,'tradition') || FAITH_TRADITIONS.includes(r.tradition);
// A court may carry the start text for its own polity. Text and source ids come together, and
// the ids name sources the package carries.
const COURT_CONTEXT_MAX_LENGTH = 600;
const validCourtContext = (court, sources) => (!Object.hasOwn(court,'contextSv') && !Object.hasOwn(court,'contextSourceIds'))
  || (text(court.contextSv) && court.contextSv.length <= COURT_CONTEXT_MAX_LENGTH && sourceRefs(court.contextSourceIds, sources));
export function validCourt(court, polityId, h, date) {
  if (!record(court) || court.polityId !== polityId || !h.settlements.some(s => s.id === court.seatId && s.polityId === polityId)) return false;
  if (!validCourtContext(court, h.sources)) return false;
  if (Object.hasOwn(court,'namePool') && !validNamePool(court.namePool)) return false;
  if (court.staffNameSv !== undefined && !validStaffName(court.staffNameSv)) return false;
  if (!['people','families','religions','offices','cities'].every(k => validIds(court[k]))) return false;
  const people = new Map(court.people.map(p => [p.id,p]));
  const families = new Set(ids(court.families)), religions = new Set(ids(court.religions));
  if (!people.has(court.rulerId) || court.offices.find(o => o.id === 'ruler')?.holderId !== court.rulerId) return false;
  if (!court.people.every(p => ['documented','generated'].includes(p.identityOrigin) && validLabel(p) && generatedName(p)
    && families.has(p.familyId) && religions.has(p.religionId) && validClaims(p.claims, h.sources)
    && p.claims.identity?.status === (p.identityOrigin === 'generated' ? 'generated' : 'sourced')
    && p.claims.mechanics?.status === 'generated'
    && (!Object.hasOwn(p,'bornAt') || (Object.hasOwn(p.claims,'bornAt') && validBirth(p.bornAt,date)))
    && (p.identityOrigin !== 'documented' || Object.hasOwn(p.claims,'kinship'))
    && ['legalParentIds','spouseIds'].every(k => Array.isArray(p[k]) && unique(p[k])
      && claimedRelation(p,k) && p[k].every(id => id !== p.id && people.has(id)))
    && p.spouseIds.every(id => list(people.get(id).spouseIds).includes(p.id)))) return false;
  if (engineCourtFailures(court).length) return false;
  if (!court.families.every(f => people.get(f.headId)?.familyId === f.id
    && (f.religionId === undefined || religions.has(f.religionId)) && validClaims(f.claims, h.sources))) return false;
  if (!court.offices.every(o => (o.holderId === null || people.has(o.holderId)) && validClaims(o.claims, h.sources))) return false;
  if (!court.religions.every(r => (r.leaderId == null || people.has(r.leaderId)) && validTradition(r) && validClaims(r.claims, h.sources))) return false;
  if (!court.cities.every(c => h.settlements.some(s => s.id === c.settlementId && s.regionId === c.regionId && s.polityId === polityId)
    && families.has(c.familyId) && validClaims(c.claims, h.sources))) return false;
  return court.mechanics?.status === 'generated' && text(court.mechanics.noteSv);
}
// Pure court boundary for callers that already validated the scenario assets.
// Geometry and redistribution checks still belong to validateHistoricalScenario.
export function validateHistoricalCourt(h, { date, polityId } = {}) {
  try {
    if (!record(h) || h.schemaVersion !== 1 || h.kind !== 'historical'
      || h.calendar !== 'proleptic-gregorian-no-year-zero'
      || !['contentId', 'contentVersion', 'eraLabelSv', 'contextSv', 'coverageNoteSv'].every(k => text(h[k]))
      || !validSources(h.sources)) return failure('invalidContent');
    for (const value of [date, h.bookmarkDate, ...(h.validFrom || h.validTo ? [h.validFrom, h.validTo] : [])]) {
      const checked = validateHistoricalStartDate(value);
      if (!checked.ok || checked.date !== value) return failure('invalidDate');
    }
    if (h.validFrom || h.validTo) {
      if (!sourceRefs(h.dateSourceIds, h.sources) || compareGameDates(h.validFrom, h.validTo) > 0
        || compareGameDates(date, h.validFrom) < 0 || compareGameDates(date, h.validTo) > 0) return failure('unsupportedDate');
    } else if (date !== h.bookmarkDate) return failure('unsupportedDate');
    if (!safeId(polityId) || !h.playablePolityIds?.includes(polityId)
      || !h.polities?.some(p => p.id === polityId && text(p.nameSv) && playablePolityKind(p))) return failure('invalidPolity');
    if (!validCourt(h.courtSeeds?.[polityId], polityId, h, date)) return failure('invalidCourt');
    return { ok: true, contentId: h.contentId, contentVersion: h.contentVersion, date, polityId };
  } catch { return failure('invalidContent'); }
}
