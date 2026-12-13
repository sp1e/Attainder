// Seat markers: a realm whose only presence on the map is a seat gets a coloured point and its name.
// The list is built in seatMarkers.js; a press is handled in Nations.jsx (handleRegionClick).
// Spec: world-cultures phase 7, R18.
import React, { useEffect, useMemo, useState } from "react";
import { Layer, Source } from "react-map-gl/maplibre";
import { getNationColors } from "../../runtime/assets.js";
import { useLibraryState } from "../../runtime/library.js";
import { useCourtView } from "../../runtime/useCourtView.js";
import { useSeatCities } from "./SeatRulers.jsx";
import { seatMarkerCollection, seatMarkersOf } from "./seatMarkers.js";
import { useWorldState } from "./useWorldState.js";

const rgbCss = (value) => {
  if (Array.isArray(value) && value.length >= 3) return `rgb(${value[0]}, ${value[1]}, ${value[2]})`;
  return typeof value === "string" && value ? value : null;
};
const FALLBACK_COLOR = "#c9c2ad";

const SHAPE_LAYOUT = { "circle-sort-key": 1 };
const SHAPE_PAINT = {
  "circle-radius": 7,
  "circle-color": ["get", "color"],
  "circle-stroke-color": "#f7f6f0",
  "circle-stroke-width": 1.5,
};
const LABEL_LAYOUT = {
  "text-field": ["get", "realmName"],
  "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"],
  "text-size": 12,
  "text-anchor": "top",
  "text-offset": [0, 0.9],
  "text-optional": true,
};
const LABEL_PAINT = {
  "text-color": ["get", "color"],
  "text-halo-color": "rgba(8,12,18,0.9)",
  "text-halo-width": 1.1,
  "text-halo-blur": 0.3,
};

const SeatMarkers = () => {
  const { activeGameId } = useLibraryState();
  const { hasCourt } = useCourtView(activeGameId);
  const cities = useSeatCities(activeGameId, hasCourt);
  const { polityOverrides, lostSeatIds } = useWorldState();
  const [palette, setPalette] = useState({});
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const again = () => setEpoch((count) => count + 1);
    window.addEventListener("oh:colors-updated", again);
    return () => window.removeEventListener("oh:colors-updated", again);
  }, []);
  useEffect(() => {
    let current = true;
    getNationColors()
      .then((next) => { if (current) setPalette(next ?? {}); })
      .catch((error) => console.warn("[map] the seat markers: the colours could not be read:", error));
    return () => { current = false; };
  }, [activeGameId, epoch]);

  const data = useMemo(() => {
    const colorOf = (id) => rgbCss(palette[id]) ?? polityOverrides?.[id]?.color ?? FALLBACK_COLOR;
    return seatMarkerCollection(seatMarkersOf({ cities, polityOverrides, lostSeatIds, colorOf }));
  }, [cities, palette, polityOverrides, lostSeatIds]);

  if (!data.features.length) return null;
  return (
    <Source id="seat-markers-source" type="geojson" data={data}>
      <Layer id="seat-markers-shapes" type="circle" layout={SHAPE_LAYOUT} paint={SHAPE_PAINT} />
      <Layer id="seat-markers-labels" type="symbol" layout={LABEL_LAYOUT} paint={LABEL_PAINT} />
    </Source>
  );
};

export default SeatMarkers;
