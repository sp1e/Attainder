export const SCHEMA_VERSION = 1;
export const RULES_VERSION = 'hadara-1.0.0';
export const CONTENT_VERSION = 'hadara-1.0.0';
export const ADULT_AGE = 18;

// Explicit public projections: authored or saved metadata never inherits private
// runtime stores or arbitrary nested properties through object spreading.
const publicText = (value, keys) => Object.fromEntries(keys.filter(key => typeof value?.[key] === 'string').map(key => [key, value[key]]));
const publicSourceIds = value => Array.isArray(value) ? value.filter(id => typeof id === 'string') : [];
export function publicHistoricalOrigin(value) {
  if (!value || typeof value !== 'object') return undefined;
  const result = publicText(value, ['contentId', 'contentVersion', 'calendar', 'bookmarkDate', 'eraLabelSv', 'contextSv', 'calendarNoteSv', 'coverageNoteSv', 'polityNoteSv', 'mechanicsNoteSv']);
  if (Array.isArray(value.coverage)) result.coverage = value.coverage.map(entry => ({ ...publicText(entry, ['area', 'status', 'noteSv']), sourceIds: publicSourceIds(entry.sourceIds) }));
  if (value.sources && typeof value.sources === 'object') result.sources = Object.fromEntries(Object.entries(value.sources).map(([id, source]) => [id,
    publicText(source, ['title', 'institution', 'url', 'locator', 'retrievedAt', 'license', 'chronology', 'uncertainty', 'review'])]));
  return result;
}
function publicClaims(value, keys) {
  const claims = {};
  for (const key of keys) {
    const claim = value.claims?.[key];
    if (claim && ['sourced', 'uncertain', 'generated'].includes(claim.status)) claims[key] = {
      ...publicText(claim, ['status', 'noteSv']), sourceIds: publicSourceIds(claim.sourceIds),
    };
  }
  return claims;
}
export function publicPersonOrigin(value) {
  if (!value || typeof value !== 'object') return undefined;
  return { ...publicText(value, ['identityOrigin', 'originLabelSv']), claims: publicClaims(value, ['identity', 'bornAt', 'sex', 'legalParentIds', 'spouseIds', 'kinship', 'survival', 'mechanics', 'culture']) };
}
export function publicReligionOrigin(value) {
  if (!value || typeof value !== 'object') return undefined;
  return { claims: publicClaims(value, ['identity', 'mechanics']) };
}
export const ARCHETYPES = {
  commander: { name: 'Fältherren', ability: 'Samordnad mobilisering', action: 'mobilize', description: 'Stärk arméns beredskap under tre år. Kräver aktivt härskarmandat.', cost: 35 },
  steward: { name: 'Förvaltaren', ability: 'Förvaltningsreform', action: 'reform', description: 'Reformera skatteförvaltningen i tre år. Familjerna kräver inflytande.', cost: 30 },
  diplomat: { name: 'Diplomaten', ability: 'Försoningsråd', action: 'concord', description: 'Förhandla fram stöd från familjer och religiösa institutioner.', cost: 30 },
  scholar: { name: 'Läraren', ability: 'Kunglig akademi', action: 'academy', description: 'Grunda en bestående akademi som stärker kommande generationers utbildning.', cost: 60 },
  legislator: { name: 'Lagstiftaren', ability: 'Successionsreform', action: 'succession_law', description: 'Byt tronföljd i ordningen förstfödslorätt, förtjänst, val och delat arv. Familjerna reagerar.', cost: 40 },
  guardian: { name: 'Beskyddaren', ability: 'Helgedomsfördrag', action: 'sanctuary', description: 'Säkra religiöst stöd genom ett tidsbundet fördrag.', cost: 30 },
  schemer: { name: 'Intrigören', ability: 'Underrättelsenät', action: 'network', description: 'Upptäck en dold plan och förbättra beredskapen mot maktövertagande.', cost: 25 },
  builder: { name: 'Byggherren', ability: 'Vattenledningsprogram', action: 'aqueduct', description: 'Anlägg vattenledningar. Projektet kan fortsätta under nästa ledare.', cost: 50 },
};
export const TRAITS = {
  ambitious: { name: 'Ambitiös', description: 'Värderar ämbete och erkännande; känner belastning av att ge upp makt.' },
  cautious: { name: 'Försiktig', description: 'Värderar trygghet och motsätter sig oförberedda risker.' },
  compassionate: { name: 'Medkännande', description: 'Vill skydda människor; lider av grymhet och svek.' },
  dutiful: { name: 'Plikttrogen', description: 'Vill fullgöra löften och ämbeten även under personlig konflikt.' },
  greedy: { name: 'Girig', description: 'Värderar egendom och inkomster; ogillar dyra gåvor.' },
  vengeful: { name: 'Hämndlysten', description: 'Minns oförrätter och söker återupprättelse.' },
  gregarious: { name: 'Sällskaplig', description: 'Söker relationer och kan återhämta sig genom gemenskap.' },
  devout: { name: 'From', description: 'Värderar den egna tron och religiösa förpliktelser.' },
  honest: { name: 'Ärlig', description: 'Säger sanningen även när den kostar något.' },
  deceitful: { name: 'Bedräglig', description: 'Ljuger lätt och döljer sina avsikter när det lönar sig.' },
  trusting: { name: 'Godtrogen', description: 'Tror gott om andra och märker sällan att någon spelar ett spel.' },
  paranoid: { name: 'Misstänksam', description: 'Ser hot bakom vänliga ord och litar knappt på någon.' },
  brave: { name: 'Modig', description: 'Möter fara med rak rygg och drar sig inte undan strid.' },
  craven: { name: 'Feg', description: 'Väjer för fara och söker skydd när det blir hett.' },
  calm: { name: 'Lugn', description: 'Behåller fattningen under tryck och väger sina ord.' },
  wrathful: { name: 'Vredgad', description: 'Brusar snabbt upp och handlar i vredesmod.' },
  generous: { name: 'Generös', description: 'Delar med sig av pengar och gunst utan att räkna.' },
  cruel: { name: 'Grym', description: 'Finner nöje i andras lidande och straffar hårt.' },
  diligent: { name: 'Flitig', description: 'Arbetar uthålligt och fullföljer det som är påbörjat.' },
  lazy: { name: 'Lat', description: 'Skyr möda och skjuter upp det som kräver ansträngning.' },
  content: { name: 'Förnöjsam', description: 'Nöjer sig med sin lott och söker sällan mer makt.' },
  zealous: { name: 'Nitisk', description: 'Driver sin tro och sina ideal med brinnande iver.' },
  cynical: { name: 'Cynisk', description: 'Tvivlar på höga ideal och räknar med att alla har baktankar.' },
  just: { name: 'Rättvis', description: 'Dömer efter lag och bevis och behandlar lika fall lika.' },
  arbitrary: { name: 'Godtycklig', description: 'Dömer efter humör och gunst snarare än efter regler.' },
  curious: { name: 'Nyfiken', description: 'Vill veta och prova nytt, gärna det som andra låter vara.' },
};
export const OPPOSITE_TRAITS = [['honest', 'deceitful'], ['trusting', 'paranoid'], ['brave', 'craven'], ['calm', 'wrathful'], ['generous', 'greedy'], ['compassionate', 'cruel'], ['diligent', 'lazy'], ['content', 'ambitious'], ['zealous', 'cynical'], ['just', 'arbitrary']];
export const RULE_PROVENANCE = [
  { id: 'generational-abilities', source: 'https://www.designer-notes.com/old-world-designer-notes-7-characters/', sourceDate: '2021-09-07', dlc: null, kind: 'own-adaptation', description: 'Personbundna förmågor; våra åtta förmågor, kostnader och varaktigheter är egen design.' },
  { id: 'personality-stress', source: 'https://www.reddit.com/r/CrusaderKings/comments/ha32zg/dev_diary_31_stress/', sourceDate: '2020-06-16', dlc: 'CK3 grundsystem', kind: 'own-adaptation', description: 'Personlig kostnad och AI-prioritering; vikter och trösklar är våra.' },
  { id: 'political-opinion', source: 'https://www.designer-notes.com/old-world-designer-notes-8-opinion/', sourceDate: '2021-09-15', dlc: null, kind: 'own-adaptation', description: 'Skilda person- och gruppkanaler. Tjänstelojalitet och stödformler är egna regler.' },
  { id: 'causal-stories', source: 'https://www.designer-notes.com/old-world-designer-notes-9-events/', sourceDate: '2021-09-30', dlc: null, kind: 'own-adaptation', description: 'Händelser återanvänder minnen och deltagare. Våra berättelser och kunskapsregler är egna.' },
  { id: 'separate-inheritance', source: 'https://store.steampowered.com/news/posts/?appids=1158310&enddate=1723550372&feed=steam_community_announcements', sourceDate: '2024-08-13', dlc: 'Roads to Power', kind: 'own-adaptation', description: 'Familjens maktbas skiljs från ämbetet; vår antika successionsmodell är egen.' },
  { id: 'governor-eligibility', source: 'https://mohawkgames.com/2025/05/28/old-world-update-135/', sourceDate: '2025-05-28', dlc: null, kind: 'own-design', description: 'Äldre Garrison-krav används inte. Vårt krav är myndighet, livsstatus och giltig utnämning.' },
  { id: 'campaign-identity', source: 'user-decision:2026-10-30', sourceDate: '2026-10-30', dlc: null, kind: 'user-decision', description: 'Spelaren väljer rike eller familj vid kampanjstart.' },
];
export const FAMILY_SEEDS = [
  { id: 'family-arel', name: 'Arel', color: '#c49b53', religionId: 'dawn', names: ['Arel', 'Iset', 'Sera', 'Tarek', 'Mira', 'Neri'], traits: ['dutiful', 'ambitious'], archetype: 'commander' },
  { id: 'family-namar', name: 'Namar', color: '#a65949', religionId: 'river', names: ['Namar', 'Dara', 'Kelan', 'Talia', 'Eren', 'Lysa'], traits: ['ambitious', 'vengeful'], archetype: 'schemer' },
  { id: 'family-eshmun', name: 'Eshmun', color: '#527c8b', religionId: 'river', names: ['Eshmun', 'Maren', 'Barek', 'Yara', 'Lior', 'Suri'], traits: ['greedy', 'cautious'], archetype: 'steward' },
  { id: 'family-safra', name: 'Safra', color: '#7b648e', religionId: 'dawn', names: ['Safra', 'Amat', 'Danel', 'Reva', 'Tamar', 'Zuri'], traits: ['devout', 'compassionate'], archetype: 'guardian' },
];
// The engine's succession laws; the historical validator and the authored-court seed both check against this list.
// The order is the reform cycle.
export const SUCCESSION_LAWS = Object.freeze(['primogeniture', 'merit', 'elective', 'partition']);
export const SUCCESSION_LAW_LABELS_SV = Object.freeze({ primogeniture: 'förstfödslorätt', merit: 'förtjänst', elective: 'val', partition: 'delat arv' });
// The rule each law applies, as the succession panel states it.
export const SUCCESSION_LAW_RULES_SV = Object.freeze({ primogeniture: 'Äldsta erkända barn, därefter familjen och rådet', merit: 'Rådets meriterade utnämning', elective: 'Val efter förmåga bland vuxna i härskarens hus, därefter husets barn efter ålder och sist hovets övriga vuxna', partition: 'Äldsta erkända barn ärver tronen; upp till tre yngre vuxna barn i härskarens hus delar husets arv och grundar egna hus' });
// The council seats (council.js). The electors (electors.js) read them here: council.js imports actionOdds.js, which must stay out of the Succession module's import group.
export const COUNCIL_SEATS = Object.freeze(['chancellor', 'general', 'spymaster']);
// Kinds of historical polity; a non-state polity can stand on the map but is never playable.
export const POLITY_KINDS = Object.freeze(['state', 'city-state', 'confederation', 'chiefdom', 'non-state']);
export const POLITY_KIND_LABELS_SV = Object.freeze({ state: 'stat', 'city-state': 'stadsstat', confederation: 'förbund', chiefdom: 'hövdingadöme', 'non-state': 'statslöst samhälle' });
// The opinion rows a pair holds before any cause: toward oneself, and within one house (ledger.js opinionReasons).
export const OPINION_BASE_LABELS_SV = Object.freeze({ self: 'Egen person', sharedFamily: 'Gemensam familj' });
export const SKILL_LABELS = { command: 'Befäl', stewardship: 'Förvaltning', diplomacy: 'Diplomati', learning: 'Lärdom', intrigue: 'Intrig', prowess: 'Kampförmåga' };
export const NAME_POOL = ['Adara', 'Belen', 'Ciran', 'Dema', 'Eris', 'Fara', 'Galen', 'Hessa', 'Ilan', 'Jara', 'Keris', 'Luma', 'Meran', 'Nara', 'Orin', 'Pella', 'Ramin', 'Sela', 'Tiran', 'Vera'];
