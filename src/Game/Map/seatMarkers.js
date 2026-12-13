// Seat markers on the map: a realm whose only presence is a seat gets a coloured point and its name.
// The list is built from the package's cities; SeatMarkers.jsx draws it.
// Spec: world-cultures phase 7, R18.

/** One entry per marker city that has an owner, a point and a seat the realm still holds. */
export function seatMarkersOf({ cities, polityOverrides = {}, lostSeatIds = [], colorOf }) {
  const features = Array.isArray(cities?.features) ? cities.features : [];
  const lost = new Set(Array.isArray(lostSeatIds) ? lostSeatIds : []);
  const markers = [];
  for (const feature of features) {
    const props = feature?.properties;
    if (props?.marker !== true) continue;
    const polityId = typeof props.owner === "string" ? props.owner : "";
    if (!polityId) continue;
    const coordinates = feature.geometry?.type === "Point" ? feature.geometry.coordinates : null;
    const [longitude, latitude] = Array.isArray(coordinates) ? coordinates : [];
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;
    const settlementId = String(props.id ?? "");
    if (lost.has(settlementId)) continue;
    markers.push({
      polityId,
      settlementId,
      realmName: polityOverrides?.[polityId]?.name ?? polityId,
      cityName: props.name ?? settlementId,
      longitude,
      latitude,
      court: props.seat === true,
      color: colorOf(polityId),
    });
  }
  return markers;
}

export function seatMarkerCollection(markers) {
  return {
    type: "FeatureCollection",
    features: markers.map((marker) => ({
      type: "Feature",
      properties: { ...marker },
      geometry: { type: "Point", coordinates: [marker.longitude, marker.latitude] },
    })),
  };
}

/** The selection a press on a marker makes, and whether it also opens the player's own court. */
export function seatMarkerClick(marker, { playerPolity }) {
  return {
    feature: {
      source: "city",
      name: marker.cityName,
      population: null,
      capital: true,
      tier: 3,
      ownerCode: marker.polityId,
      hostRegionId: null,
      hostRegionName: null,
      lng: marker.longitude,
      lat: marker.latitude,
    },
    openCourt: marker.court && marker.polityId === playerPolity,
  };
}
