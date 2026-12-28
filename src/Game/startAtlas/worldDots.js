// The Atlas start screen's world map: land as a matrix of dots on an equirectangular grid,
// drawn once as SVG paths. The coastlines are the approved Atlas draft's own simplified
// outlines (longitude,latitude pairs), not a map source; they only need to read as the world
// at a glance. Everything here is pure, so the map and its tests share it.

// Land outlines, one closed polygon per string.
const LAND = [
  // North and Central America
  "-168,66 -162,70 -156,71.3 -141,69.7 -128,70 -115,68.5 -108,68 -100,68 -95,71 -88,68.5 -82,69.5 -82,66 -87,64 -93,61 -94.5,58.7 -90,57 -82,55 -79.5,52 -79,55 -77,60 -72,61.5 -65,60 -61,56 -56,52 -60,50 -66,50 -65,47.8 -61,46 -64,44.5 -66,44.5 -70,43 -70,41.7 -74,40.5 -76,38 -76,35 -81,31 -80,27 -80,25.2 -82,26 -83,29.5 -86,30.3 -89,30 -90,29 -94,29.5 -97,27.5 -97.5,23 -96,19 -94.5,18.2 -91,18.7 -90.5,21 -87,21.5 -88,18 -88.5,15.8 -84,15.5 -83.2,11 -80,9 -77.5,8.5 -77.3,7.7 -80,7.3 -85.7,10 -87.5,13 -92,14.3 -96,15.7 -100,17 -105.5,20 -105.5,22.5 -109,25.5 -112.5,29.5 -114.8,31.6 -113.2,29 -111,26 -109.5,23.2 -112,24.8 -114.5,27.8 -115.8,30.3 -117,32.5 -120.5,34.5 -122.5,37.5 -124,40.3 -124.2,43 -124,46.5 -123,48.3 -125,50 -128,51.5 -130,54.5 -134,57 -138,59 -146,60.5 -152,59.5 -157,57.5 -163,55 -158,58.5 -162,60 -165,62 -168,65.5",
  // Greenland
  "-73,78.5 -60,82 -35,83.5 -18,81.5 -20,76 -22,70.5 -32,68 -41,64.5 -44,60 -49,61 -53,66 -55,70 -62,76",
  // The Canadian Arctic and Newfoundland
  "-80,73.5 -70,71 -62,66.5 -68,62.8 -76,64.8 -90,70","-118,71 -105,73 -100,70 -112,68.5","-90,76.5 -75,79 -62,82 -85,83 -92,81","-59,47.6 -56,51.5 -53,47 -55.5,46.8",
  // South America
  "-77.5,8.5 -75.5,10.8 -72,12 -70,12.2 -64,10.6 -61,10.5 -60,8.5 -57,6 -52,5 -50,1.5 -50,0 -45,-1.5 -40,-3 -35,-5.5 -34.8,-8 -37,-12 -39,-15 -39.5,-18 -41,-22 -44,-23 -48,-26 -48.5,-28.5 -52,-32 -54,-34.5 -57.2,-36.2 -62,-39 -65,-41 -65,-45 -67.5,-46.5 -66,-48 -68.5,-50.5 -69,-52.5 -68.3,-54.2 -72,-54 -75,-50 -75.5,-46 -73.5,-42 -73.5,-37 -71.5,-30 -70.5,-25 -70.3,-18.5 -76,-14 -78.5,-8.5 -81,-5.5 -80.2,-2.5 -80,1 -78.5,2 -77.5,5 -77.3,7.7",
  // Africa and Madagascar
  "-9.5,30 -6,35.8 -2,35 3,36.8 10,37.2 11,35 10.2,33.5 15,32.3 20,31 20,32.5 23,32.7 30,31.2 32.3,31.3 32.6,29.9 33.5,27.5 35,24 37.2,20.5 38.5,18 41,14.8 43.2,12.6 44,10.5 51.2,11.8 51,10 48,5 44,1.5 41,-1.5 39.5,-5 39,-8 40.5,-11 40.6,-15 35.5,-19 35.5,-24 33,-26 32.8,-28.8 30,-31.5 27,-33.8 23,-34 20,-34.8 18.4,-34 17.8,-30.5 15,-26.5 14.4,-22 11.7,-17 13.7,-12 12.3,-6 9,-1 9.5,2 9.5,4 6,4.3 4,6.3 -1,5.2 -4.5,5.2 -7.5,4.4 -11,6.8 -13.2,9 -15.5,11.5 -17.3,14.7 -16.5,19.5 -17,21 -15,25 -13,27.7 -10,29.5",
  "49.3,-12 50.5,-15.5 49.5,-18 47.2,-25 45,-25.5 43.5,-23 44.3,-19.5 44,-16.5 47,-15",
  // Eurasia
  "-9,37 -9.5,39 -9,43 -2,43.5 -1.5,46 -4.5,48.3 -1.5,48.7 1.5,50.3 4,51.5 8,53.5 8.5,55.5 8,57.2 10.5,57.7 10.5,55 12.5,54.2 14,54 18,54.8 21,55 21,57.5 24,57.2 24,59.3 30,60 26,60.5 22,60.3 21.5,63 24,65.8 18,63.2 17,61 18.5,60 16.5,57 15.5,56 13,55.5 12.8,56.5 11.2,58.5 8,58 5.5,59 5,62 10,64 14,67.5 18,70 25,71 31,70.3 33,69.4 41,67 34,66.5 33,66 38,64.5 40,66 44,66.5 44,68.5 53,68.8 60,69 66,69 68,72 73,72.5 80,73.5 87,75 100,77 105,77.7 113,74 125,73.5 130,71 140,72.5 150,71.5 160,70 170,70 180,68.8 180,65 175,64.5 171,62.5 164,60 162,58 163,56 160,53 156.7,51 155.8,55 155,59 150,59.5 143,59.2 137,54 141,53 140,48 135,43 131,42.5 129.5,40.5 128,38.5 129.4,36 129,35 126.5,34.5 126.3,37 125,38 125,39.5 124.5,39.8 121.5,40.7 118,39 117.7,38.5 119,37.2 122.5,37.3 120.5,36 119.2,35 121,32 122,30 120.5,27 118,24.5 113,22.2 110,21 108,21.5 106,19 108.5,16 109,12 107,10.5 105,8.7 104.8,10.5 100.5,13 99,10 100.5,7 103,5 104,1.5 101.5,2.8 100.3,6 98.3,8 98.5,13 97.5,16.5 94.5,16 94,19 92,21 90,22 87,21.5 85,19.5 82,16.5 80.2,15 80,10.5 78,8.3 76.5,9 75,12 73.5,16 72.8,20 72.5,21.5 70,21 68.5,23.5 66.5,25.3 61.5,25.2 57,25.7 56.5,27 52,27.8 50.2,30 48.5,30 48,29.5 50.5,26 51.5,25 51.5,26 54,24.2 56,26 56.4,24.5 59.8,22.5 57.5,19 55,17 52,16 48,14 45,12.8 43.3,12.7 42.8,16 41,19 39,21.5 36.5,26 35,28 34.3,27.8 33.6,28.5 32.6,29.9 32.3,31.2 34.2,31.3 35,33 35.8,35.5 36,36.5 32,36.2 30,36.5 28,36.7 27,37.2 26.3,39 26.2,40.1 26,40.7 24,40.9 22.8,40.4 23.3,39.2 24,38.2 23,36.5 22.5,36.5 21.5,37 21.3,38.2 20.2,39.5 19.5,40.5 19.4,42 16.5,43.5 14,45.2 13.7,45.7 12.3,45.3 12.5,44 13.7,43.5 14.5,42.2 16,41.9 18,40.3 18.5,40.1 17.2,40.4 16.6,39.7 17,39 16.5,38.4 16,38 15.7,38.3 15.7,39.8 14,40.8 12.5,41.5 10.5,42.8 9,44.3 7.5,43.8 6,43 3.5,43.3 3,42.2 0.5,40.5 -0.3,39.4 0.2,38.7 -0.8,37.6 -2,36.7 -4.5,36.5 -5.4,36 -6.3,36.8 -7.5,37.1",
  // Islands
  "-5.7,50 1.5,51 1.7,52.8 0,53.5 -0.2,54.8 -2,55.8 -2,57.5 -3.5,57.7 -5,58.6 -6.2,57.5 -5.6,56 -4.8,55 -3,54.7 -3,53.3 -4.7,52.7 -5.2,51.7 -3.2,51.4 -4.5,50.5",
  "-10,52 -8.5,51.6 -6,52.2 -6,54 -5.5,54.8 -7.3,55.3 -8.7,54.3 -10,53.7",
  "-24,65.5 -22,66.5 -16,66.5 -13.5,65 -15,64.2 -19,63.4 -22.5,63.8",
  "12.5,38 15.6,38.2 15.1,36.7 12.5,37.6","8.2,41 9.7,41.1 9.6,39.2 8.5,39","8.6,42.5 9.5,43 9.4,41.4","23.5,35.4 26.2,35.3 24,35","32.3,35 34.5,35.6 33.5,34.6",
  "79.8,9.5 81.8,7.5 81,6 80,6.5","11,79 20,80.5 27,80 18,77","52,71 56,73.5 68,76.5 60,75 55,72",
  "-85,22 -82,23.2 -78,22.5 -74.2,20.2 -77.5,19.9 -81,22","-74.3,18.5 -71.5,19.9 -68.5,18.6 -71.5,17.8",
  "130.9,34 132,35.5 135.5,35.7 137,37 139.5,38.5 140,40.5 141.5,41.2 142,39.5 141,37 140.8,35.7 139.8,35 138,34.7 136.8,34.5 135,33.7 134.5,34.7 132.5,34.2",
  "140,42 141,45.4 145.5,43.5 143,42","130,33.5 131.8,33.3 131.5,31.3 130.5,31 129.8,32.7","132.5,33 134,34.2 134.5,33.7 133,32.8",
  "142,46 143.5,49 143,53.5 142,54 142,50","120.2,23 121,25 121.9,24.5 120.8,22","108.7,19.2 110.5,20 111,19.5 109.5,18.2",
  "120.5,18.5 122,18.3 122,16 124,13.5 121,13.8 120,14.5 119.8,16.2","122,8 124,9.2 126.5,8 126,6 125,5.7 123.5,7","122,11 124,12 125.5,11 124.5,10 123,9.5",
  "95.3,5.5 98,4 100.5,2 104,-1 106,-3.5 105.8,-5.8 102,-4 99,-1.5 97,2.5","105.3,-6.5 108,-6.3 112,-6.7 114.5,-7.7 114.5,-8.7 110,-8.2 106,-7",
  "109,1.5 111,2 113,3.5 115.5,5 117.5,6.5 119,5 118,2 117.5,1 116.5,-3 114.5,-4 111.5,-3.2 110,-2.5 109,-0.5",
  "119.5,-5.5 119.5,-1 120.5,1 124.8,1.5 122,-0.8 123.2,-3 121.5,-4.5 122.5,-5 120.5,-5.5",
  "131,-1 134,-0.8 138,-1.7 141,-2.7 145,-4.5 147.5,-6 147.5,-8 150.5,-10.5 147,-10 144,-7.8 141,-9 138,-8.2 137.5,-5.5 133,-4 132,-2.5",
  "115,-8.5 124,-9 125,-10 120,-10 115,-9",
  "113.5,-22 114,-26 115,-30 115,-34 118,-35 123,-34 126,-32.5 131,-31.5 134,-32.7 137.8,-33.5 138.5,-35.5 140.5,-38 144,-38.5 146.5,-39 150,-37.5 151,-34 153,-31 153.5,-28 152.8,-25.5 150,-22.5 146.5,-19 145.5,-15 143.5,-14 142.5,-10.8 141.5,-13 141.5,-17 139,-17.5 136,-15.2 137,-12 135,-12 132.5,-11.3 130,-13 129.5,-15 126,-14 122.5,-17.5 121,-19.5 118,-20 114.5,-21.7",
  "144.7,-40.8 148.3,-40.8 148,-43 146,-43.6",
  "172.7,-34.5 175.5,-37 178.5,-37.7 176,-39.5 175,-41.5 173.5,-39.5 174.5,-37","172.7,-40.5 174.2,-41.7 173,-43.7 170.5,-46.3 166.5,-46 168.5,-44 171,-42.5"
];
// Inland seas cut out of the land: the Black Sea and the Caspian.
const WATER = [
  "28,41.5 29.2,41.2 31.5,41.1 35,42 38,41 41.5,41.5 41.5,43 38,44.5 37.5,46 35,45.2 33,46 31,46.5 30.5,46 29.7,45 28.7,44 28,42.5",
  "47,45 50,46.5 53,45.5 52.5,42 53,39.5 54,37 50.5,37 49,39 49.5,40.5 48,42 47.5,43.5"
];

// World units per degree, the grid's latitude range and its spacing in degrees.
export const UNITS_PER_DEGREE = 10;
export const LAT_TOP = 84;
export const LAT_BOTTOM = -57;
const STEP = 1.5;
export const WORLD_WIDTH = 360 * UNITS_PER_DEGREE;
export const WORLD_HEIGHT = (LAT_TOP - LAT_BOTTOM) * UNITS_PER_DEGREE;

export const projectX = lon => (lon + 180) * UNITS_PER_DEGREE;
export const projectY = lat => (LAT_TOP - lat) * UNITS_PER_DEGREE;

const parsePolygon = text => text.trim().split(/\s+/).map(pair => pair.split(',').map(Number));

// The longitudes where a polygon's edges cross the latitude, sorted. With the even-odd rule a
// point of that row is inside when it lies between the first and second crossing, the third and
// fourth, and so on: the same answer as casting a ray from it, for the whole row at once.
function crossings(points, lat) {
  const found = [];
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i][0], yi = points[i][1], xj = points[j][0], yj = points[j][1];
    if ((yi > lat) !== (yj > lat)) found.push(((xj - xi) * (lat - yi)) / (yj - yi) + xi);
  }
  return found.sort((a, b) => a - b);
}

const covered = (spans, lon) => {
  for (let i = 0; i + 1 < spans.length; i += 2) if (lon > spans[i] && lon < spans[i + 1]) return true;
  return false;
};

let dots = null;
// Every grid point on land, as [lon, lat]; computed on first use and kept.
export function worldDots() {
  if (dots) return dots;
  const land = LAND.map(parsePolygon), water = WATER.map(parsePolygon);
  const found = [];
  for (let lat = LAT_TOP - STEP / 2; lat > LAT_BOTTOM; lat -= STEP) {
    const landSpans = land.map(points => crossings(points, lat)).filter(spans => spans.length > 0);
    const waterSpans = water.map(points => crossings(points, lat)).filter(spans => spans.length > 0);
    if (landSpans.length === 0) continue;
    for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) {
      if (landSpans.some(spans => covered(spans, lon)) && !waterSpans.some(spans => covered(spans, lon))) found.push([lon, lat]);
    }
  }
  dots = Object.freeze(found);
  return dots;
}

// One path of zero-length segments; a round line cap draws each as a dot.
export const dotPath = list => list.map(([lon, lat]) => `M${projectX(lon).toFixed(1)} ${projectY(lat).toFixed(1)}h.01`).join('');

// The dots around a seat, split into a near ring and a wider one, for the glow under a pin.
// Distances are in degrees, with longitude shortened by the latitude's cosine.
export function dotsAround(pin, list = worldDots()) {
  const near = [], mid = [];
  const shrink = Math.cos((pin.lat * Math.PI) / 180);
  for (const dot of list) {
    const distance = Math.hypot((dot[0] - pin.lon) * shrink, dot[1] - pin.lat);
    if (distance <= 5.2) near.push(dot);
    else if (distance <= 10.5) mid.push(dot);
  }
  return { near, mid };
}

// The camera that fits the given pins into a box of the stage, as { k, tx, ty }: world units are
// scaled by k and moved by tx, ty. The span is padded and kept between `min` and `max` pixels per
// degree, so one pin is not shown at street level and the whole world still fits a small box.
export function fitCamera(pins, box, { minLon = 36, minLat = 24, min = 1.2, max = 7 } = {}) {
  const lons = pins.map(pin => pin.lon), lats = pins.map(pin => pin.lat);
  const west = Math.min(...lons), east = Math.max(...lons), south = Math.min(...lats), north = Math.max(...lats);
  const spanLon = Math.max(east - west, minLon) * 1.1, spanLat = Math.max(north - south, minLat) * 1.3;
  const perDegree = Math.max(min, Math.min(box.w / spanLon, box.h / spanLat, max));
  const k = perDegree / UNITS_PER_DEGREE;
  const centreLon = (west + east) / 2, centreLat = (south + north) / 2;
  return { k, tx: box.l + box.w / 2 - projectX(centreLon) * k, ty: box.t + box.h / 2 - projectY(centreLat) * k };
}

// The whole inhabited world, for when no pin is in play.
export const WORLD_VIEW = Object.freeze([{ lon: -150, lat: 62 }, { lon: 170, lat: -40 }]);
export const WORLD_VIEW_LIMITS = Object.freeze({ min: 1, max: 6, minLon: 200, minLat: 80 });
