import { addGameMonths, compareGameDates } from '../gameDates.js';
import { COUNCIL_SEATS } from './content.js';
import { PRECISION_BANDS, precisionFor } from './actionOdds.js';
import { spymasterOf } from './extensions.js';
import { getPersonalOpinion, logEvent } from './ledger.js';
import { activeRepresentative, charge, controlledFamily, rulerOf } from './representation.js';

// The council: chancellor, general and spymaster. Service turns a councillor's hidden loyalty into what the seat gives the realm, and the player reads loyalty only through the spymaster.
// Nothing here draws randomness. Only loyaltyDriftStep, chancellorStep and rewardCouncillor write to the state.
// An NPC's ambition is derived on every read and never stored: { ...copy(p) } copies every person field into view.people.

export { COUNCIL_SEATS };
// The office that governs the seat of a seat-marker realm: the one place the realm holds, where the ruler already sits.
const governsMarkerSeat = (state, office) => office.kind === 'governor' && state.cities[office.cityId]?.placement === 'marker';
// The ruler holds no council seat and does not govern a marker seat, so no appointment, petition or promise may put her there.
export const rulerBarred = (state, office, person) => Boolean(person && office && (COUNCIL_SEATS.includes(office.id) || governsMarkerSeat(state, office)) && person.id === state.offices.ruler.holderId);

const SERVICE = Object.freeze({ opinionWeight: 0.3, dutiful: 10, ambitious: 5, faithful: 70, reliable: 50, reluctant: 30 });
const INTRIGUE_FACTOR = Object.freeze({ reluctant: 0.75, unreliable: 0.5 });
const DRIFT = Object.freeze({ warmOpinion: 20, warm: 1, coldOpinion: -20, cold: -2, grievance: -10, aggrieved: -1 });
const YIELD = Object.freeze({ divisor: 25, max: 12 });
const REWARD = Object.freeze({ silver: 20, orders: 1, tag: 'generous', loyalty: 8, months: 12 });
const THRONE_INFLUENCE = 50;
// The seat that presents the odds of an action in each skill.
const ADVISOR_SEATS = Object.freeze({ intrigue: 'spymaster', diplomacy: 'chancellor', prowess: 'general' });
const SERVICE_DISPLAY = Object.freeze({ min: 5, max: 95 });
const PRECISION_ORDER = Object.freeze(['three', 'five', 'exact']);
const LOYALTY_LABELS = Object.freeze({
  five: Object.freeze(['mycket svag', 'svag', 'jämn', 'stark', 'mycket stark']),
  three: Object.freeze(['svag', 'oviss', 'stark']),
});
const AMBITION_LABELS = Object.freeze({ throne: 'Tronen', office: 'Ett ämbete', city: 'En stad', wealth: 'Rikedom', security: 'Trygghet' });
const REFUSALS = Object.freeze({ seat: 'Välj ett av rådets ämbeten.', vacant: 'Ämbetet är vakant.', ruler: 'Härskarens ämbete kan inte belönas.', self: 'Du kan inte belöna dig själv.', recent: 'Rådsmedlemmen belönades nyligen.', noSeat: 'Inget av rådets ämbeten kan belönas.' });

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = (value) => (Number.isFinite(value) ? value : 0);
const hasTrait = (person, trait) => Array.isArray(person.traits) && person.traits.includes(trait);

// The living holder of a seat. A dead holder leaves the seat vacant.
function seatHolder(state, officeId) {
  const person = state.people[state.offices[officeId]?.holderId];
  return person && !person.diedAt ? person : null;
}

const isRuler = (state, person) => person.id === rulerOf(state)?.id;

// Why a seat's holder cannot be rewarded, or '' when she can. rewardCouncillor and filledSeats share this, so the command and the menu agree.
function rewardBar(state, person) {
  if (person.id === activeRepresentative(state)?.id) return REFUSALS.self;
  return isRuler(state, person) ? REFUSALS.ruler : '';
}

/** The new ruler leaves the offices rulerBarred closes to her: crown calls this. Each stands vacant with the accession as its reason, and nobody is dismissed. */
export function vacateRulerSeats(state, personId, reason) {
  for (const office of Object.values(state.offices)) {
    if (!personId || office.holderId !== personId || !(COUNCIL_SEATS.includes(office.id) || governsMarkerSeat(state, office))) continue;
    office.holderId = null;
    office.history.push({ personId: null, date: state.date, reason });
  }
}

// The ruler holds no council seat: crown empties it, and appoint and the realm's own appointments pass her over. The engine's opinion of oneself
// is 100, which says nothing of how she serves, so a ruler or regent found in a seat (an older save) counts 0.
function opinionOfRuler(state, person) {
  const ruler = rulerOf(state);
  return ruler && !isRuler(state, person) ? getPersonalOpinion(state, person.id, ruler.id) : 0;
}

/** How well a seat's holder serves, 0..100, or null when the seat is vacant. */
export function serviceOf(state, officeId) {
  const person = seatHolder(state, officeId);
  if (!person) return null;
  const temper = (hasTrait(person, 'dutiful') ? SERVICE.dutiful : 0) - (hasTrait(person, 'ambitious') ? SERVICE.ambitious : 0);
  return clamp(Math.round(person.loyalty + opinionOfRuler(state, person) * SERVICE.opinionWeight + temper), 0, 100);
}

/** The councillor who presents the odds of an action in `skill`, or null when the skill has no seat or the seat is vacant. A holder who serves below 30 flatters. The caller decides whether the player rules. */
export function advisorFor(state, skill) {
  const officeId = Object.hasOwn(ADVISOR_SEATS, skill) ? ADVISOR_SEATS[skill] : null;
  const person = officeId ? seatHolder(state, officeId) : null;
  if (!person) return null;
  return { personId: person.id, name: person.name, officeId, officeName: state.offices[officeId].name, flatters: serviceOf(state, officeId) < SERVICE.reluctant };
}

export function serviceTier(service) {
  if (service >= SERVICE.faithful) return 'trogen';
  if (service >= SERVICE.reliable) return 'pålitlig';
  return service >= SERVICE.reluctant ? 'motvillig' : 'opålitlig';
}

// Service of 50 or more leaves intrigue alone, so Phase 2's numbers hold. So does holding no council seat.
function intrigueFactor(service) {
  if (service === null || service >= SERVICE.reliable) return 1;
  return service >= SERVICE.reluctant ? INTRIGUE_FACTOR.reluctant : INTRIGUE_FACTOR.unreliable;
}

/** The intrigue a person brings to the crown's watch: their own, scaled down when they hold a council seat and serve below 50. */
export function effectiveIntrigue(state, person) {
  const officeId = COUNCIL_SEATS.find((id) => seatHolder(state, id)?.id === person.id);
  const service = officeId ? serviceOf(state, officeId) : null;
  return Math.floor(finite(person.skills?.intrigue) * intrigueFactor(service));
}

/** The intrigue behind every reading of loyalty: the spymaster's effective intrigue, else half the representative's, rounded down. */
export function readerIntrigue(state) {
  const spymaster = spymasterOf(state);
  if (spymaster) return effectiveIntrigue(state, spymaster);
  return Math.floor(finite(activeRepresentative(state)?.skills?.intrigue) / 2);
}

export function loyaltyPrecision(state) {
  return precisionFor(readerIntrigue(state));
}

/** Loyalty in words, or as a number at 'exact'. The bands are the odds bands; values above their top of 95 land in the top band, so a band always contains the true value. */
export function loyaltyLabel(value, precision) {
  if (precision === 'exact') return `${value} av 100`;
  const index = PRECISION_BANDS[precision].findIndex((band) => value <= band.max);
  return LOYALTY_LABELS[precision].at(index);
}

/** The coarser of two precisions. */
export function capPrecision(a, b) {
  return PRECISION_ORDER[Math.min(PRECISION_ORDER.indexOf(a), PRECISION_ORDER.indexOf(b))];
}

/** Whether the spymaster sees through an advisor's flattery: a living spymaster who is not the advisor and reads loyalty at five bands or better. */
export function flatteryRevealed(state, advisorId) {
  const spymaster = spymasterOf(state);
  return Boolean(spymaster) && spymaster.id !== advisorId && loyaltyPrecision(state) !== 'three';
}

/** A person's loyalty as the player may read it, or null for the representative. Reads only. */
export function presentLoyalty(state, person) {
  if (person.id === activeRepresentative(state)?.id) return null;
  const precision = loyaltyPrecision(state);
  return { label: loyaltyLabel(person.loyalty, precision), precision };
}

function holdsFewerCities(state, family) {
  const cities = Object.values(state.cities);
  const held = (familyId) => cities.filter((city) => city.familyId === familyId).length;
  return Object.keys(state.families).some((familyId) => held(familyId) > held(family.id));
}

/** What a person wants most, as an id of AMBITION_LABELS: the first match of throne, office, city, wealth and security. Derived on every read. */
export function ambitionOf(state, person) {
  const family = state.families[person.familyId], ambitious = hasTrait(person, 'ambitious');
  if (ambitious && !isRuler(state, person) && finite(family?.influence) >= THRONE_INFLUENCE && opinionOfRuler(state, person) <= 0) return 'throne';
  const holdsOffice = Object.values(state.offices).some((office) => office.holderId === person.id);
  if (!holdsOffice && (ambitious || person.goal?.type === 'office')) return 'office';
  if (family?.headId === person.id && holdsFewerCities(state, family)) return 'city';
  return hasTrait(person, 'greedy') ? 'wealth' : 'security';
}

/** The year's drift for each living councillor, once each: warmth toward the ruler raises loyalty; coldness and the family's grievance lower it. */
export function loyaltyDriftStep(state) {
  const holders = new Set(COUNCIL_SEATS.map((id) => seatHolder(state, id)).filter(Boolean));
  for (const person of holders) {
    const opinion = opinionOfRuler(state, person), grievance = finite(state.families[person.familyId]?.grievance);
    const drift = (opinion >= DRIFT.warmOpinion ? DRIFT.warm : opinion <= DRIFT.coldOpinion ? DRIFT.cold : 0) + (grievance <= DRIFT.grievance ? DRIFT.aggrieved : 0);
    person.loyalty = clamp(person.loyalty + drift, 0, 100);
  }
}

/** The year's gain or loss from the chancellor's service, in silver. 0 when the seat is vacant. */
export function chancellorYield(state) {
  const chancellor = seatHolder(state, 'chancellor');
  if (!chancellor) return 0;
  const amount = Math.round((finite(chancellor.skills?.stewardship) * (serviceOf(state, 'chancellor') - SERVICE.reliable)) / YIELD.divisor);
  return clamp(amount, -YIELD.max, YIELD.max) + 0; // `+ 0` turns the −0 of a small loss into 0
}

/** Pays the yield with no separate event and returns the actual treasury delta for annual accounting. */
export function chancellorStep(state) {
  const before = state.realm.treasury;
  state.realm.treasury = Math.round(Math.max(0, state.realm.treasury + chancellorYield(state)) * 100) / 100;
  return Math.round((state.realm.treasury - before) * 100) / 100;
}

/** The reward_councillor command: realm silver for loyalty, once a year per councillor. The caller has checked the mandate. The public event names the councillor and nothing of the loyalty. */
export function rewardCouncillor(state, officeId, events) {
  if (!COUNCIL_SEATS.includes(officeId)) throw new Error(REFUSALS.seat);
  const person = seatHolder(state, officeId);
  if (!person) throw new Error(REFUSALS.vacant);
  const bar = rewardBar(state, person);
  if (bar) throw new Error(bar);
  const cooldown = person.cooldowns.council_reward;
  if (cooldown && compareGameDates(cooldown, state.date) > 0) throw new Error(REFUSALS.recent);
  charge(state, REWARD.silver, { publicFunds: true, orders: REWARD.orders, tag: REWARD.tag });
  person.loyalty = clamp(person.loyalty + REWARD.loyalty, 0, 100);
  person.cooldowns.council_reward = addGameMonths(state.date, REWARD.months);
  logEvent(state, events, 'councillor_rewarded', `${person.name} belönades`, `${person.name} fick en belöning ur statskassan.`, [person.id, rulerOf(state)?.id]);
}

/** The seats the reward command's office field offers, as `{ id, name }`: filled, and held by neither the ruler nor the person acting. */
export function filledSeats(state) {
  const open = COUNCIL_SEATS.filter((id) => { const holder = seatHolder(state, id); return holder && !rewardBar(state, holder); });
  return open.map((id) => ({ id, name: `${state.offices[id].name} · ${seatHolder(state, id).name}` }));
}

/** Why the reward action is closed, given the seats filledSeats offers: '' while one is open. */
export const rewardClosedReason = (seats) => (seats.length ? '' : REFUSALS.noSeat);

function presentSeat(state, officeId, precision) {
  const holder = seatHolder(state, officeId);
  const service = holder ? clamp(serviceOf(state, officeId), SERVICE_DISPLAY.min, SERVICE_DISPLAY.max) : null;
  return { officeId, name: state.offices[officeId].name, holderId: holder?.id ?? null, holderName: holder?.name ?? 'Vakant', serviceLabel: holder ? loyaltyLabel(service, precision) : null };
}

function presentAmbitions(state) {
  const ownFamilyId = controlledFamily(state)?.id;
  const heads = Object.values(state.families).filter((family) => family.id !== ownFamilyId).map((family) => state.people[family.headId]);
  return heads.filter((head) => head && !head.diedAt).map((head) => ({ personId: head.id, name: head.name, ambitionLabel: AMBITION_LABELS[ambitionOf(state, head)] }));
}

/** The council as the player sees it: the seats at the reader's precision, and the ambitions of the other houses' heads at five bands or better. Reads only. */
export function presentCouncil(state) {
  const precision = loyaltyPrecision(state);
  return { seats: COUNCIL_SEATS.map((officeId) => presentSeat(state, officeId, precision)), ambitions: precision === 'three' ? [] : presentAmbitions(state) };
}
