import test from "node:test";
import assert from "node:assert/strict";
import { MAP_LAYER_ORDER, beforeIdInOrder, buildEffectiveMapLayerOrder, enforceMapLayerOrder } from "./mapLayerOrder.js";

const index = (id) => MAP_LAYER_ORDER.indexOf(id);

test("political fills and borders remain below cities markers and units", () => {
  for (const political of [
    "regions-fill",
    "custom-regions-fill-far",
    "custom-regions-repair-fill-far",
    "custom-regions-fill",
    "custom-regions-repair-fill",
    "ownership-transition-flood",
    "ownership-transition-sweep-fill",
    "polity-boundaries-shadow",
    "polity-boundaries",
  ]) {
    assert.ok(index(political) >= 0, `${political} is missing from canonical order`);
    assert.ok(index(political) < index("cities-shapes"));
    assert.ok(index(political) < index("cities-labels"));
    assert.ok(index(political) < index("markers-shapes-strategic"));
    assert.ok(index(political) < index("units-fill"));
  }
});

test("the historical relief lies over every fill and under the borders", () => {
  for (const fill of ["custom-regions-fill-far", "custom-regions-fill", "custom-regions-repair-fill", "regions-fill", "custom-regions-disputed-vnext", "group-areas-tint"]) {
    assert.ok(index("relief-over-fills") > index(fill), `relief is above ${fill}`);
  }
  assert.ok(index("relief-over-fills") < index("polity-boundaries-shadow"));
  assert.ok(index("relief-over-fills") < index("polity-boundaries"));
});

test("sovereign polity boundaries remain above political fills", () => {
  assert.ok(index("polity-boundaries-shadow") > index("custom-regions-disputed-vnext"));
  assert.ok(index("polity-boundaries") > index("polity-boundaries-shadow"));
  assert.ok(index("polity-boundaries") > index("regions-fill"));
});

test("late political fills are deterministically moved underneath existing object layers", () => {
  let order = [
    "basemap",
    "polity-boundaries",
    "cities-shapes",
    "cities-labels",
    "units-fill",
    "custom-regions-fill",
  ];
  const layers = new Set(order);
  const map = {
    getLayer: (id) => layers.has(id) ? { id } : undefined,
    getLayersOrder: () => [...order],
    getStyle: () => ({ layers: order.map((id) => ({ id })) }),
    moveLayer: (id) => {
      order = order.filter((item) => item !== id);
      order.push(id);
    },
  };

  assert.equal(enforceMapLayerOrder(map), true);
  assert.deepEqual(order, [
    "basemap",
    "custom-regions-fill",
    "polity-boundaries",
    "cities-shapes",
    "cities-labels",
    "units-fill",
  ]);
  assert.equal(enforceMapLayerOrder(map), false);
});

test("NatGeo reference lines and labels are promoted above political fills but below OH polity typography", () => {
  const styleLayers = [
    { id: "basemap-fill" },
    { id: "natgeo-road", metadata: { "openhistoria:natgeo-reference-tier": "line" } },
    { id: "natgeo-admin1-label", metadata: { "openhistoria:natgeo-reference-tier": "label" } },
  ];
  const map = { getStyle: () => ({ layers: styleLayers }) };
  const effective = buildEffectiveMapLayerOrder(map);
  assert.ok(effective.indexOf("natgeo-road") > effective.indexOf("custom-regions-disputed-vnext"));
  assert.ok(effective.indexOf("natgeo-road") < effective.indexOf("polity-boundaries-shadow"));
  assert.ok(effective.indexOf("natgeo-admin1-label") > effective.indexOf("polity-boundaries"));
  assert.ok(effective.indexOf("natgeo-admin1-label") < effective.indexOf("country-curved-labels"));
  assert.ok(effective.indexOf("natgeo-admin1-label") < effective.indexOf("polity-text-renderer"));
});

test("layer-order enforcement physically promotes tagged NatGeo references out from under fills", () => {
  let order = [
    "basemap-fill",
    "natgeo-road",
    "natgeo-city",
    "custom-regions-fill",
    "custom-regions-disputed-vnext",
    "polity-boundaries-shadow",
    "polity-boundaries",
    "polity-text-renderer",
    "cities-labels",
  ];
  const styleLayers = [
    { id: "basemap-fill" },
    { id: "natgeo-road", metadata: { "openhistoria:natgeo-reference-tier": "line" } },
    { id: "natgeo-city", metadata: { "openhistoria:natgeo-reference-tier": "label" } },
  ];
  const layers = new Set(order);
  const map = {
    getLayer: (id) => layers.has(id) ? { id } : undefined,
    getLayersOrder: () => [...order],
    getStyle: () => ({ layers: styleLayers }),
    moveLayer: (id) => {
      order = order.filter((item) => item !== id);
      order.push(id);
    },
  };

  assert.equal(enforceMapLayerOrder(map), true);
  assert.ok(order.indexOf("natgeo-road") > order.indexOf("custom-regions-disputed-vnext"));
  assert.ok(order.indexOf("natgeo-road") < order.indexOf("polity-boundaries-shadow"));
  assert.ok(order.indexOf("natgeo-city") > order.indexOf("polity-boundaries"));
  assert.ok(order.indexOf("natgeo-city") < order.indexOf("polity-text-renderer"));
});

test("PTR-0 polity text renderer stays above legacy polity labels and below cities", () => {
  assert.ok(index("polity-text-renderer") > index("country-labels"));
  assert.ok(index("polity-text-renderer") < index("cities-shapes"));
  assert.ok(index("polity-text-renderer") < index("cities-labels"));
});

test("a realm's outline sits over the relief and under the borders, and the player's edge over them", () => {
  const index = (id) => MAP_LAYER_ORDER.indexOf(id);
  for (const id of ["polity-outline-band", "polity-outline-light", "polity-own-edge"]) assert.ok(index(id) >= 0, id);
  assert.ok(index("relief-over-fills") < index("polity-outline-band"));
  assert.ok(index("polity-outline-band") < index("polity-outline-light"));
  assert.ok(index("polity-outline-light") < index("polity-boundaries-shadow"));
  assert.ok(index("polity-boundaries") < index("polity-own-edge"));
  assert.ok(index("polity-own-edge") < index("group-areas-outline-casing"));
});

test("seat markers sit above cities and below map markers", () => {
  assert.ok(index("seat-markers-shapes") > index("cities-labels"));
  assert.ok(index("seat-markers-labels") > index("seat-markers-shapes"));
  assert.ok(index("seat-markers-labels") < index("markers-shapes-strategic"));
});

test("a late layer goes under the first later layer the map has, and on top when none is there", () => {
  assert.equal(beforeIdInOrder("seat-markers-shapes", () => true), "seat-markers-labels");
  assert.equal(beforeIdInOrder("seat-markers-labels", (id) => id === "units-fill" || id === "markers-shapes-local"), "markers-shapes-local");
  assert.equal(beforeIdInOrder("seat-markers-labels", () => false), undefined);
  assert.equal(beforeIdInOrder("not-a-layer", () => true), undefined);
});
