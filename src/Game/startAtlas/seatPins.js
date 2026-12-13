// Where the Atlas start screen puts a realm's pin: the approximate seat of its ruler on the start
// date, as latitude and longitude. The historical starts carry no coordinates, so this table is the
// only source; a realm missing here is listed but has no pin. `ort` is the place as Swedish writes
// it and `en` the English exonym where it differs. Values for the first 17 realms are the approved
// Atlas draft's; Copán, Aguateca and Ordu-Baliq are the seats of the realms Phase 7 makes playable.
export const SEAT_PINS = Object.freeze({
  'carolingian-realm': Object.freeze({ ort: 'Aachen', lat: 50.78, lon: 6.08 }),
  'papal-states': Object.freeze({ ort: 'Rom', en: 'Rome', lat: 41.90, lon: 12.45 }),
  'tang-empire': Object.freeze({ ort: "Chang'an", lat: 34.27, lon: 108.95 }),
  'abbasid-caliphate': Object.freeze({ ort: 'Bagdad', en: 'Baghdad', lat: 33.31, lon: 44.36 }),
  'byzantine-empire': Object.freeze({ ort: 'Konstantinopel', en: 'Constantinople', lat: 41.01, lon: 28.98 }),
  silla: Object.freeze({ ort: 'Gyeongju', lat: 35.84, lon: 129.21 }),
  'emirate-of-cordoba': Object.freeze({ ort: 'Córdoba', lat: 37.88, lon: -4.78 }),
  'aghlabid-emirate': Object.freeze({ ort: 'Kairouan', lat: 35.68, lon: 10.10 }),
  'kingdom-of-asturias': Object.freeze({ ort: 'Oviedo', lat: 43.36, lon: -5.85 }),
  'duchy-of-benevento': Object.freeze({ ort: 'Benevento', lat: 41.13, lon: 14.78 }),
  'johns-realms': Object.freeze({ ort: 'Westminster', lat: 51.50, lon: -0.13 }),
  'france-capetian': Object.freeze({ ort: 'Paris', lat: 48.86, lon: 2.35 }),
  almohad: Object.freeze({ ort: 'Marrakech', lat: 31.63, lon: -7.99 }),
  'khmer-angkor': Object.freeze({ ort: 'Angkor', lat: 13.41, lon: 103.87 }),
  'egypt-early-dynastic': Object.freeze({ ort: 'Memfis', en: 'Memphis', lat: 29.85, lon: 31.25 }),
  'aztec-empire': Object.freeze({ ort: 'Tenochtitlan', lat: 19.43, lon: -99.13 }),
  'inca-empire': Object.freeze({ ort: 'Cusco', lat: -13.53, lon: -71.97 }),
  copan: Object.freeze({ ort: 'Copán', lat: 14.84, lon: -89.14 }),
  aguateca: Object.freeze({ ort: 'Aguateca', lat: 16.42, lon: -90.19 }),
  'uyghur-khaganate': Object.freeze({ ort: 'Ordu-Baliq', lat: 47.43, lon: 102.66 }),
});

// The pin of a realm, or null when the table has none.
export const seatPinFor = polityId => (Object.hasOwn(SEAT_PINS, polityId ?? '') ? SEAT_PINS[polityId] : null);

// The seat's name in the given UI language.
export const seatName = (pin, language) => (language === 'en' && pin.en ? pin.en : pin.ort);

// "50,78° N 6,08° Ö" in Swedish, "50.78° N 6.08° E" in English.
export function seatCoordinates(pin, language) {
  const english = language === 'en';
  const degrees = value => {
    const text = Math.abs(value).toFixed(2);
    return english ? text : text.replace('.', ',');
  };
  const north = pin.lat >= 0 ? 'N' : 'S';
  const east = pin.lon >= 0 ? (english ? 'E' : 'Ö') : (english ? 'W' : 'V');
  return `${degrees(pin.lat)}° ${north} ${degrees(pin.lon)}° ${east}`;
}
