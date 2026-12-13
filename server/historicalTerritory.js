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
// How a prompt names a marker seat: its name and the id an event's seatChanges entry must carry, so the model can
// take the seat by that id.
export const seatPromptLabel = seat => {
  const id = String(seat?.id ?? '');
  const name = typeof seat?.nameSv === 'string' && seat.nameSv.trim() ? seat.nameSv.trim() : id;
  return `${name} (seat id "${id}")`;
};
// A dossier's territory line for a seat-marker realm; '' for any other polity. Shared by the dossier in
// gameplay.js and the stats worker's kernel.
export const seatMarkerTerritoryLine = (world, polityId) => {
  const seat = seatMarkerSeat(world, polityId);
  if (!seat) return '';
  return holdsSeat(world, polityId)
    ? `Territory: SEAT-MARKER realm. It holds no mapped region and rules from its seat at ${seatPromptLabel(seat)}. Count only that city and the people it directly rules; do not invent provinces.`
    : `Territory: SEAT-MARKER realm that has lost its seat at ${seatPromptLabel(seat)}. It holds no land; do not invent provinces or population for it.`;
};
