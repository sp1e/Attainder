/*! Attainder historical territory modes. AGPL-3.0-or-later (see LICENSE). */
// A polity record without `territory` is mapped: it owns region features. A seat-marker realm owns none and
// is drawn as its seat alone. No imports, so the stats worker and the client can load this module as is.
export const SEAT_MARKER = 'seat-marker';
export const GETTY_TGN_URL = /^https:\/\/www\.getty\.edu\/vow\/TGNFullDisplay\?/;

export const isSeatMarkerPolity = polity => polity?.territory?.mode === SEAT_MARKER;
export const validTerritory = polity => {
  const territory = polity?.territory;
  return territory === undefined || (territory !== null && typeof territory === 'object' && !Array.isArray(territory)
    && Object.keys(territory).length === 1 && territory.mode === SEAT_MARKER);
};
// A marker seat is placed by a Getty Thesaurus of Geographic Names record, never by a drawn area.
export const hasGettySeatSource = (settlement, sources) => Array.isArray(settlement?.sourceIds)
  && settlement.sourceIds.some(id => typeof sources?.[id]?.url === 'string' && GETTY_TGN_URL.test(sources[id].url));

// The seat of a seat-marker realm: its marker settlement in the package. Read from the whole package, not from
// courtSeeds, which a campaign narrows to the player's court. A mapped realm has no such seat.
export const seatMarkerSeat = (world, polityId) => {
  const h = world?.historicalScenario;
  const polity = (Array.isArray(h?.polities) ? h.polities : []).find(entry => entry?.id === polityId);
  if (!isSeatMarkerPolity(polity)) return null;
  return (Array.isArray(h.settlements) ? h.settlements : [])
    .find(settlement => settlement?.polityId === polityId && settlement.placement === 'marker') ?? null;
};
// A seat-marker realm holds territory while an event has not taken its seat.
export const holdsSeat = (world, polityId) => {
  const seat = seatMarkerSeat(world, polityId);
  return Boolean(seat) && !(Array.isArray(world?.lostSeatIds) && world.lostSeatIds.includes(seat.id));
};
