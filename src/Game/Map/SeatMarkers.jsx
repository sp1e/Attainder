// Seat markers: a realm whose only presence on the map is a seat gets a coloured point and its name.
// The list is built in seatMarkers.js; a press is handled in Nations.jsx (handleRegionClick).
// Spec: world-cultures phase 7, R18.
import React, { useEffect, useMemo, useState } from "react";
import { Layer, Source, useMap } from "react-map-gl/maplibre";
import { getNationColors } from "../../runtime/assets.js";
import { cityLabelOverrides, cityNameReadings } from "../../runtime/cityFeatures.js";
import { useLibraryState } from "../../runtime/library.js";
import { readNative, useTranslatorUpdates } from "../../runtime/useTranslatorUpdates.js";
import { useSeatCities } from "./SeatRulers.jsx";
import { beforeIdInOrder, enforceMapLayerOrder } from "./mapLayerOrder.js";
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
  // Under the point, so the ruler's medallion over it covers no name.
  "text-field": ["format", ["get", "realmName"], {}, ["get", "seatLine"], { "font-scale": 0.85 }],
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
  // The markers do not depend on a court view: a campaign that has none (a family or realm start) still shows them.
  const cities = useSeatCities(activeGameId, true);
  const { current: map } = useMap();
  const { polityOverrides, lostSeatIds, cityRenames } = useWorldState();
  const updates = useTranslatorUpdates();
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
    const cityLabels = cityLabelOverrides(cityNameReadings(cities, (text) => readNative(text, updates)), cityRenames);
    return seatMarkerCollection(seatMarkersOf({ cities, polityOverrides, lostSeatIds, cityLabels, colorOf }));
  }, [cities, palette, polityOverrides, lostSeatIds, cityRenames, updates]);

  const shown = data.features.length > 0;
  useEffect(() => {
    // The layers mount on top of the style; the canonical order puts them under the map markers and the units.
    const instance = map?.getMap?.();
    if (shown && instance?.style && instance.getLayer("seat-markers-shapes")) enforceMapLayerOrder(instance);
  }, [map, shown, data]);

  if (!shown) return null;
  const has = (id) => Boolean(map?.getMap?.()?.style && map.getLayer(id));
  return (
    <Source id="seat-markers-source" type="geojson" data={data}>
      <Layer id="seat-markers-shapes" type="circle" beforeId={beforeIdInOrder("seat-markers-shapes", has)} layout={SHAPE_LAYOUT} paint={SHAPE_PAINT} />
      <Layer id="seat-markers-labels" type="symbol" beforeId={beforeIdInOrder("seat-markers-labels", has)} layout={LABEL_LAYOUT} paint={LABEL_PAINT} />
    </Source>
  );
};

export default SeatMarkers;
