// Seat markers: the realms whose only presence on the map is a seat. Spec: world-cultures phase 7, R18.
import test from "node:test";
import assert from "node:assert/strict";
import { citiesWithoutSeatMarkers, seatMarkerClick, seatMarkerCollection, seatMarkersOf } from "./seatMarkers.js";

const city = (id, owner, coordinates, extra = {}) => ({
  type: "Feature",
  properties: { id, name: id, owner, seat: true, marker: true, ...extra },
  geometry: { type: "Point", coordinates },
});
const COPAN = city("copan-site", "copan", [-89.1667, 14.8667], { name: "Copán" });
const TIKAL = city("tikal-site", "tikal", [-89.65, 17.3333], { name: "Tikal", seat: false });
const CITIES = { type: "FeatureCollection", features: [COPAN, TIKAL] };
const polityOverrides = { copan: { name: "Copán" }, tikal: { name: "Tikal" } };
const colorOf = (id) => ({ copan: "#c49b53", tikal: "#ad6c5c" })[id];

test("a seat marker is a marker feature with a realm and a point, drawn in the realm's colour under its name", () => {
  assert.deepEqual(seatMarkersOf({ cities: CITIES, polityOverrides, colorOf }), [
    { polityId: "copan", settlementId: "copan-site", realmName: "Copán", cityName: "Copán", seatLine: "", longitude: -89.1667, latitude: 14.8667, court: true, color: "#c49b53" },
    { polityId: "tikal", settlementId: "tikal-site", realmName: "Tikal", cityName: "Tikal", seatLine: "", longitude: -89.65, latitude: 17.3333, court: false, color: "#ad6c5c" },
  ]);
  const collection = seatMarkerCollection(seatMarkersOf({ cities: CITIES, polityOverrides, colorOf }));
  assert.equal(collection.type, "FeatureCollection");
  assert.deepEqual(collection.features[0].geometry, { type: "Point", coordinates: [-89.1667, 14.8667] });
  assert.equal(collection.features[0].properties.color, "#c49b53");
  assert.equal(collection.features[0].properties.realmName, "Copán");
});

test("a lost seat and a feature without the marker property are not seat markers", () => {
  const aachen = city("Aachen", "carolingian-realm", [6.1053, 50.7708], { marker: undefined });
  assert.deepEqual(seatMarkersOf({ cities: { features: [aachen, COPAN] }, polityOverrides, lostSeatIds: ["copan-site"], colorOf }), []);
});

test("a seat marker draws whatever regions its realm holds", () => {
  const first = seatMarkersOf({ cities: CITIES, polityOverrides, colorOf });
  const second = seatMarkersOf({ cities: CITIES, polityOverrides, colorOf });
  assert.deepEqual(second, first);
  assert.deepEqual(seatMarkersOf({ cities: null, colorOf }), []);
});

test("a click on a seat marker selects the realm and opens only the player's own court", () => {
  const [copan, tikal] = seatMarkersOf({ cities: CITIES, polityOverrides, colorOf });
  const own = seatMarkerClick(copan, { playerPolity: "copan" });
  assert.equal(own.openCourt, true);
  assert.equal(own.feature.ownerCode, "copan");
  assert.deepEqual(own.feature, {
    source: "city", name: "Copán", population: null, capital: true, tier: 3, ownerCode: "copan",
    hostRegionId: null, hostRegionName: null, lng: -89.1667, lat: 14.8667,
  });
  assert.equal(seatMarkerClick(copan, { playerPolity: "carolingian-realm" }).openCourt, false);
  assert.equal(seatMarkerClick(tikal, { playerPolity: "tikal" }).openCourt, false);
});

const ORDU_BALIQ = city("ordu-baliq", "uyghur-khaganate", [102.659, 47.431], { name: "Ordu-Baliq", city: "Ordu-Baliq" });
const uyghur = { "uyghur-khaganate": { name: "Uiguriska khaganatet" } };
const seatLineOf = (options) => seatMarkersOf({ cities: { features: [ORDU_BALIQ] }, polityOverrides: uyghur, colorOf, ...options })[0].seatLine;

test("a marker names its seat on a second line only where the seat has a name of its own", () => {
  assert.equal(seatLineOf({}), "\nOrdu-Baliq");
  assert.equal(seatMarkersOf({ cities: CITIES, polityOverrides, colorOf })[0].seatLine, "");
  assert.equal(seatLineOf({ cityLabels: { "ordu-baliq": "Karabalgasun" } }), "\nKarabalgasun", "a reading or a rename");
  assert.equal(seatLineOf({ polityOverrides: { "uyghur-khaganate": { name: "Ordu-Baliq" } } }), "");
});

test("the city layer leaves out every seat a marker draws, and only those", () => {
  const aachen = city("aachen", "carolingian-realm", [6.1053, 50.7708], { name: "Aachen", marker: undefined });
  const all = { type: "FeatureCollection", features: [aachen, COPAN, ORDU_BALIQ] };
  const names = (collection) => collection.features.map((feature) => feature.properties.name);
  assert.deepEqual(names(citiesWithoutSeatMarkers(all)), ["Aachen"]);
  assert.deepEqual(names(citiesWithoutSeatMarkers(all, ["copan-site"])), ["Aachen", "Copán"], "a lost seat is a city again");
  assert.equal(all.features.length, 3, "the read collection is not changed");
  const mapped = { type: "FeatureCollection", features: [aachen] };
  assert.equal(citiesWithoutSeatMarkers(mapped), mapped);
  assert.equal(citiesWithoutSeatMarkers(null), null);
});
