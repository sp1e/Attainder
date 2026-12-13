// Dates on the Atlas start screen's saved games, written per language: the date inside the game and
// the time the player last opened it. The screen marks these as already translated.
const MONTHS = {
  sv: ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const english = language => language === 'en';

// A game date ("0800-12-25", "-3000-01-01") as the language writes it; anything else as given.
export function formatGameDate(value, language) {
  const match = /^(-?\d+)-(\d\d)-(\d\d)$/.exec(String(value ?? '').trim());
  if (!match) return String(value ?? '');
  const year = Number(match[1]), month = MONTHS[english(language) ? 'en' : 'sv'][Number(match[2]) - 1], day = Number(match[3]);
  if (!month) return String(value);
  const era = year < 0 ? (english(language) ? ' BCE' : ' f.Kr.') : '';
  return `${day} ${month} ${Math.abs(year)}${era}`;
}

// When the game was last opened, in the player's locale; empty when it never was.
export function formatPlayedAt(value, language) {
  const time = Date.parse(String(value ?? ''));
  if (!Number.isFinite(time)) return '';
  return new Date(time).toLocaleString(english(language) ? 'en-GB' : 'sv-SE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
