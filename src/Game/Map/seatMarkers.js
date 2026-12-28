// Seat markers on the map: a realm whose only presence is a seat gets a coloured point and its name.
// The list is built from the package's cities; SeatMarkers.jsx draws it.
// Spec: world-cultures phase 7, R18.

/**
 * One entry per marker city that has an owner, a point and a seat the realm still holds. `cityLabels` holds the names
 * the player reads where they differ from the stored ones (cityLabelOverrides). `seatLine` is the label's second line:
 * the seat's name, or nothing where the realm has the same name.
 */
export function seatMarkersOf({ cities, polityOverrides = {}, lostSeatIds = [], cityLabels = {}, colorOf }) {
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
    const realmName = polityOverrides?.[polityId]?.name ?? polityId;
    const cityName = props.name ?? settlementId;
    const shownCity = cityLabels[String(cityName).toLowerCase()] ?? cityName;
    markers.push({
      polityId,
      settlementId,
      realmName,
      cityName,
      seatLine: shownCity === realmName ? "" : `\n${shownCity}`,
      longitude,
      latitude,
      court: props.seat === true,
      color: colorOf(polityId),
    });
  }
  return markers;
}

/** The cities the city layer draws: a seat that has a marker is named by the marker alone. A lost seat is a city again. */
export function citiesWithoutSeatMarkers(cities, lostSeatIds = []) {
  const drawn = new Set(seatMarkersOf({ cities, lostSeatIds, colorOf: () => null }).map((marker) => marker.settlementId));
  if (!drawn.size) return cities;
  return { ...cities, features: cities.features.filter((feature) => !drawn.has(String(feature?.properties?.id ?? ""))) };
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
