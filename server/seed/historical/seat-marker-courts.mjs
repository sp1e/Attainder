// Seat-marker realms of the AD 800 package: three courts and three map-only city-states, each shown by its seat
// alone. Every fact comes from docs/research/world-cultures/d2-maya-ad800.json and d3-steppe-collective-rule.json;
// birth dates, courtiers, religions and succession laws are game values. AGPL-3.0-or-later.
import { claim,generated } from './dossier-courts.mjs';

// The research records in the package source shape. d2: retrievedOn, reuseRights, chronologyAsWorded and scopedClaim
// become retrievedAt, license, chronology and uncertainty. d3: the chronology joins its wording and its conversion.
const D2_REVIEW = 'Independent review recorded in docs/research/world-cultures/d2-maya-ad800.json.';
const D3_REVIEW = 'Independent review recorded in docs/research/world-cultures/d3-steppe-collective-rule.json, 24 of 24 claims confirmed.';
export const SEAT_MARKER_SOURCES_800 = {
  'tgn-copan': { title: 'Getty TGN 7018167: Copán (deserted settlement)',institution: 'Getty Research Institute, J. Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=7018167',locator: 'Record 7018167: Coordinates, place type, names, hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0; retain Getty attribution and record URL.',chronology: 'Modern vocabulary record; no regnal chronology.',uncertainty: 'Ancient-site identity and supplied decimal point; no territorial extent or palace location.',review: D2_REVIEW },
  'tgn-aguateca': { title: 'Getty TGN 7030187: Aguateca (deserted settlement)',institution: 'Getty Research Institute, J. Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=7030187',locator: 'Record 7030187: Coordinates, place type, names, hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0; retain Getty attribution and record URL.',chronology: 'Modern vocabulary record; no regnal chronology.',uncertainty: 'Ancient-site identity and supplied decimal point; no territorial extent or palace location.',review: D2_REVIEW },
  'tgn-tikal': { title: 'Getty TGN 7007807: Tikal (deserted settlement)',institution: 'Getty Research Institute, J. Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=7007807',locator: 'Record 7007807: Coordinates, place type, names, hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0; retain Getty attribution and record URL.',chronology: 'Modern vocabulary record; no regnal chronology.',uncertainty: 'Ancient-site identity and supplied decimal point; no territorial extent or palace location.',review: D2_REVIEW },
  'tgn-calakmul': { title: 'Getty TGN 7032431: Calakmul (deserted settlement)',institution: 'Getty Research Institute, J. Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=7032431',locator: 'Record 7032431: Coordinates, place type, names, hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0; retain Getty attribution and record URL.',chronology: 'Modern vocabulary record; no regnal chronology.',uncertainty: 'Ancient-site identity and supplied decimal point; no territorial extent or palace location.',review: D2_REVIEW },
  'tgn-palenque': { title: 'Getty TGN 7007153: Palenque (deserted settlement)',institution: 'Getty Research Institute, J. Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?english=Y&find=&nation=&place=&subjectid=7007153',locator: 'Record 7007153: Coordinates, place type, names, hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0; retain Getty attribution and record URL.',chronology: 'Modern vocabulary record; no regnal chronology.',uncertainty: 'Ancient-site identity and supplied decimal point; no territorial extent or palace location.',review: D2_REVIEW },
  'calvin2012': { title: 'Maya Royal Dynasties, revised by Inga E. Calvin (2012)',institution: 'FAMSI; Inga E. Calvin',url: 'https://www.famsi.org/mayawriting/calvin/royal_dynasties.pdf',locator: 'Printed pp. 3–4 (Calakmul II–III),13 (Copan IV),36–37 (Tikal IV–V); PDF pages 4–5,14,37–38',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed.',chronology: 'Tikal ca.AD 800? / ca.AD 810?; Calakmul ca.AD 771–789?; Copán AD 763–810?.',uncertainty: 'Named rulers, qualified chronologies and Copán maternal relation.',review: D2_REVIEW },
  'mcneil2013': { title: 'Investigando el colapso maya y período Postclásico en Río Amarillo, Copán, Honduras (2013)',institution: 'Cameron McNeil, Edy Barrios, Cassandra Bill, Walter Burgos, Raquel Macario; Museo Nacional de Arqueología y Etnología, Guatemala, XXVI Simposio',url: 'https://www.asociaciontikal.com/wp-content/uploads/2017/07/Simp26-35-McNeil-et-al.pdf',locator: 'Printed p. 422, Breve historia; PDF page3',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed.',chronology: '810 DC;822 d.C.; Altar 1:798 DC (9.18.8.5.16) or 850 DC (10.1.1.0.16).',uncertainty: 'Yax Pasaj last mention810; Altar L event 822; Río Amarillo date alternatives.',review: D2_REVIEW },
  'barrois2011': { title: 'El Glifo-Emblema, un glifo dinástico maya (2011)',institution: 'Ramzy Barrois and Hugo García; Museo Nacional de Arqueología y Etnología, Guatemala, XXIV Simposio',url: 'https://www.mesoweb.com/Simposio/pdf/24/Barrios_y_Garcia.2011.pdf',locator: 'Printed pp. 939–940: introduction and El fin de la dinastía del Petexbatun; PDF pages 1–2',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed.',chronology: 'Tan Te’ K’inich770–802 DC; Stelae 7 and 19; later La Amelia802–807 is authors’ reconstruction.',uncertainty: 'Tan Te’ K’inich at Aguateca; partly hypothetical dynastic-title interpretation.',review: D2_REVIEW },
  'inomata1997': { title: 'Aguateca Archaeological Project: A Study of Classic Maya Household Organization and Domestic Activities',institution: 'Takeshi Inomata, University of Arizona; FAMSI',url: 'https://www.famsi.org/reports/96022/96022Inomata01.pdf',locator: 'Two-page report; p. 1 opening, pp. 1–2 residential observations',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed.',chronology: 'Research Year 1997; FAMSI © 2000; late eighth century A.D.; end of Late Classic period.',uncertainty: 'Late-eighth-century fortification, late-Classic attack and household archaeology; no named royal800 family.',review: D2_REVIEW },
  'd3-tgn-8711890': { title: 'Getty TGN 8711890: Ordu-Baliq',institution: 'Getty Research Institute, J.Paul Getty Trust',url: 'https://www.getty.edu/vow/TGNFullDisplay?find=&place=&nation=&logic=&note=&role=&subjectid=8711890',locator: 'Full record: preferred/alternate names, decimal Coordinates, place types and hierarchy',retrievedAt: '2026-11-07',license: 'ODC-By-1.0',chronology: 'None; no independent calendar or relative-date arithmetic.',uncertainty: 'No polygon acceptance or daily personal presence follows from an authority record.',review: D3_REVIEW },
  'd3-getty-rights': { title: 'Data & Services for Vocabularies',institution: 'Getty Research Institute, J.Paul Getty Trust',url: 'https://www.getty.edu/research-conservation/tools-databases/vocabularies/data-services/',locator: 'Licensing and Citations, Licensing and General',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: 'None; no independent calendar or relative-date arithmetic.',uncertainty: 'Licenses vocabulary data, not unrelated maps or source images.',review: D3_REVIEW },
  'd3-dai-capital': { title: 'Nomads in the Orkhon Valley: The ancient Uyghur capital Karabalgasun (745–840)',institution: 'German Archaeological Institute (DAI), Mongolian-German Orkhon Expedition',url: 'https://www.dainst.org/en/research/projects/noslug/5297',locator: 'Opening project summary; Overview',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '745–840; None; no independent calendar or relative-date arithmetic.',uncertainty: 'A capital-site span does not locate a ruler physically there on 800-12-25 or approve an imperial polygon.',review: D3_REVIEW },
  'd3-mackerras': { title: 'Relations between the Uighurs and Tang China, 744–840; adapted from Uygur-Tang Relations, Central Asian Survey 19(2), 223–234 (2000)',institution: 'Colin Mackerras, Griffith University; DergiPark institutional journal repository',url: 'https://dergipark.org.tr/en/download/article-file/3797515',locator: 'Printed p.94 and note 4; pp.98–99 Diplomatic Relations; pp.100–101 Relations Through Diplomatic Marriages',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '795; 805; 808; 787; None; no independent calendar or relative-date arithmetic.',uncertainty: 'The chronology disagreement is explicit. Succession by coup is not a statutory electoral law. Later 807 priestly activity and 821 marriage delegations are not projected onto 800.',review: D3_REVIEW },
  'd3-iranica-inscription': { title: 'Karabalgasun ii.The Inscription (2010)',institution: 'Yutaka Yoshida; Encyclopaedia Iranica',url: 'https://www.iranicaonline.org/articles/karabalgasun-the-inscription/',locator: 'Opening identification of the eighth qaghan; paragraph beginning The rest of the inscription; Sogdian line 16 / Chinese columnXIII discussion',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '795–808; 821 CE; None; no independent calendar or relative-date arithmetic.',uncertainty: 'The monument is later than 800; its high-official list is not an 800 roster. The name/title of the eighth dedicatee must not be assigned to the seventh ruler.',review: D3_REVIEW },
  'd3-thierry': { title: 'Les monnaies de Boquq qaghan des Ouighours (795–808), Turcica 30, 263–278 (1998)',institution: 'François Thierry; Peeters scholarly journal',url: 'https://poj.peeters-leuven.be/content.php?id=2004301&journal_code=TURC&url=article',locator: 'Public French and English abstracts; identity argument in final paragraphs',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '795–808; None; no independent calendar or relative-date arithmetic.',uncertainty: 'Abstract only. The proposed numismatic identification is not treated as a universally settled personal-name equivalence.',review: D3_REVIEW },
  'd3-kovalev': { title: 'Uyghur Khaganate, The Encyclopedia of Empire (2016)',institution: 'Roman K.Kovalev; Wiley',url: 'https://onlinelibrary.wiley.com/doi/10.1002/9781118455074.wbeoe093',locator: 'Public Abstract',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '744–840; None; no independent calendar or relative-date arithmetic.',uncertainty: 'Only abstract read; it supplies no exact office roster or confederate voting constitution.',review: D3_REVIEW },
  'd3-cambridge-uighurs': { title: 'The Uighurs, chapter 12, The Cambridge History of Early Inner Asia (1990), pp.317–342',institution: 'Colin Mackerras; Cambridge University Press',url: 'https://www.cambridge.org/core/books/abs/cambridge-history-of-early-inner-asia/uighurs/5EDCA8414EB81B737294DA7F21575D72',locator: 'Public Summary, three opening paragraphs',retrievedAt: '2026-11-07',license: 'Reference only; no source prose or images redistributed',chronology: '742; 744; 747; 744 to 840; None; no independent calendar or relative-date arithmetic.',uncertainty: 'Only summary read; the founding coalition must not be frozen as an unchanged AD 800 constitution.',review: D3_REVIEW },
};

const DOCUMENTED_LABEL_SV = 'Dokumenterad person; spelvärden är genererade';
// The ruler of a seat-marker court: documented identity, generated birth date, and the survival and kinship claims of the research.
const documentedRuler = ({ identity,survival,kinship,bornAtSv }) => people => {
  const ruler = people[0];
  ruler.identityOrigin = 'documented'; ruler.originLabelSv = DOCUMENTED_LABEL_SV;
  Object.assign(ruler.claims,{ identity,bornAt: generated(bornAtSv),kinship,survival });
};
const courtFaith = placeSv => ({ religionName: `Hovets religion i ${placeSv}`,
  religionClaim: generated(`Källorna i den här fasen namnger ingen religion för hovet i ${placeSv} år 800. Religionen är genererad för spelet.`) });
const courtierNames = placeSv => ['Härförare','Kansler','Präst'].map(office => `${office} i ${placeSv} (genererad)`);
const GETTY_SITE_SV = 'Ungefärlig ortsmarkör från Getty, som för platsen som en övergiven bosättning. Punkten anger varken palats eller gräns.';
const ELECTIVE_RULE_SV = 'Valordningen är en spelregel.';

const COPAN_SEAT = { id: 'copan-site',nameSv: 'Copán',coordinates: [-89.1667,14.8667],regionId: 'physical-1199',placement: 'marker',sourceIds: ['tgn-copan'],noteSv: GETTY_SITE_SV };
const AGUATECA_SEAT = { id: 'aguateca-site',nameSv: 'Aguateca',coordinates: [-90.203,16.399],regionId: 'physical-1199',placement: 'marker',sourceIds: ['tgn-aguateca','inomata1997'],
  noteSv: `${GETTY_SITE_SV} Inomata beskriver en befästning under det sena 700-talet och ett förödande angrepp i slutet av senklassisk tid. Inget av dem dateras exakt till år 800. Gettys post placerar platsen både i Mexiko och i Guatemala.` };
const ORDU_BALIQ_SEAT = { id: 'ordu-baliq',nameSv: 'Ordu-Baliq',coordinates: [102.659,47.431],regionId: 'physical-1380',placement: 'marker',sourceIds: ['d3-tgn-8711890','d3-dai-capital'],
  noteSv: 'Ungefärlig ortsmarkör från Getty. DAI anger Karabalgasun som uigurernas huvudstad 745–840. Khaganens närvaro här på bokmärkets dag är inte belagd.' };

// Three courts on the PAPAL_STATES_800 pattern: one documented ruler, three generated courtiers named by office and seat.
export const SEAT_MARKER_PLAYABLES_800 = [
  { polityId: 'copan',seat: COPAN_SEAT,successionLaw: 'elective',
    court: {
      religionId: 'copan-court-faith',rulerId: 'yax-pasaj-chan-yopaat',partnerId: null,household: [],
      rulerName: 'Yax Pasaj Chan Yopaat',rulerBornAt: '0745-01-01',rulerOfficeName: 'Härskare',familyId: 'yax-pasaj-household',familyName: 'Yax Pasajs hushåll',
      nonRulingFamiliesFirst: true,
      courtierNames: courtierNames('Copán'),courtierBornAt: i => `0${760+i}-01-01`,
      annotatePeople: documentedRuler({
        identity: claim('sourced','Calvin räknar honom som den sextonde härskaren i Copán, med regeringstiden 763–810? och tronbestigning 28 juni 763.',['calvin2012']),
        survival: claim('uncertain','Regeringstiden 763–810? omfattar både 25 och 31 december 800. McNeil nämner honom sista gången 810, men omnämnandet kan vara i efterhand.',['calvin2012','mcneil2013']),
        kinship: claim('sourced','Hans mor var Lady Chak Nik Ye Xook från Palenque. Hon ingår inte i hovet, och hennes överlevnad år 800 är inte belagd.',['calvin2012']),
        bornAtSv: 'Ingen källa ger födelseår. Den första januari 745 är ett spelvärde.' }),
      rulerOfficeClaim: claim('sourced','Calvin räknar Yax Pasaj Chan Yopaat som Copáns sextonde härskare från 763.',['calvin2012']),
      contextSv: 'Juldagen år 800. Yax Pasaj Chan Yopaat härskar i Copán sedan 763. Copán visas på kartan bara med sitt säte, utan ritat område.',
      contextSourceIds: ['calvin2012','tgn-copan'],
      ...courtFaith('Copán'),
      successionNoteSv: `${ELECTIVE_RULE_SV} Källorna ger ingen tronföljdsregel för Copáns hov år 800.`,
      staffNameSv: 'Hovfolk i Copán',
    } },
  { polityId: 'aguateca',seat: AGUATECA_SEAT,successionLaw: 'elective',
    court: {
      religionId: 'aguateca-court-faith',rulerId: 'tan-te-kinich',partnerId: null,household: [],
      rulerName: 'Tan Te’ K’inich',rulerBornAt: '0750-01-01',rulerOfficeName: 'Härskare',familyId: 'tan-te-kinich-household',familyName: 'Tan Te’ K’inichs hushåll',
      nonRulingFamiliesFirst: true,
      courtierNames: courtierNames('Aguateca'),courtierBornAt: i => `0${762+i}-01-01`,
      annotatePeople: documentedRuler({
        identity: claim('sourced','Barrois och García placerar honom i Aguateca 770–802 och knyter honom till den gudomliga Mutul-titeln på stelerna 7 och 19.',['barrois2011']),
        survival: claim('uncertain','Den publicerade tiden 770–802 omfattar december 800. Att han levde och styrde just den dagen är inte prövat mot de daterade inskrifterna.',['barrois2011']),
        kinship: claim('uncertain','Underlaget belägger inget hushåll. Utgrävda bostäder i Aguateca namnger inget kungligt äktenskap och ingen kunglig familj år 800.',['inomata1997']),
        bornAtSv: 'Ingen källa ger födelseår. Den första januari 750 är ett spelvärde.' }),
      rulerOfficeClaim: claim('sourced','Barrois och García placerar Tan Te’ K’inich som härskare i Aguateca 770–802.',['barrois2011']),
      contextSv: 'Juldagen år 800. Tan Te’ K’inich härskar i Aguateca, enligt Barrois och García åren 770–802. Aguateca visas på kartan bara med sitt säte, utan ritat område.',
      contextSourceIds: ['barrois2011','tgn-aguateca'],
      ...courtFaith('Aguateca'),
      successionNoteSv: `${ELECTIVE_RULE_SV} Källorna ger ingen tronföljdsregel för Aguatecas hov år 800.`,
      staffNameSv: 'Hovfolk i Aguateca',
    } },
  { polityId: 'uyghur-khaganate',seat: ORDU_BALIQ_SEAT,successionLaw: 'elective',
    court: {
      religionId: 'uyghur-court-faith',rulerId: 'huaixin',partnerId: null,household: [],
      rulerName: 'Huaixin',rulerBornAt: '0755-01-01',rulerOfficeName: 'Khagan',familyId: 'huaixin-household',familyName: 'Huaixins hushåll',
      nonRulingFamiliesFirst: true,
      courtierNames: courtierNames('Ordu-Baliq'),courtierBornAt: i => `0${765+i}-01-01`,
      annotatePeople: documentedRuler({
        identity: claim('sourced','Khagan över uigurerna sedan 795. Huaixin är en titel från Tanghovet, inte ett belagt födelsenamn.',['d3-mackerras']),
        survival: claim('sourced','Mackerras föredrar 808 framför 805 som slutår för regeringen. Båda åren ligger efter bokmärket, och kronologin är osäker.',['d3-mackerras']),
        kinship: claim('uncertain','Ingen källa knyter en namngiven maka till Huaixin. Prinsessan Xian’an ingår därför inte i hovet, och inga barn läggs till.',['d3-mackerras']),
        bornAtSv: 'Ingen källa ger födelseår. Den första januari 755 är ett spelvärde.' }),
      rulerOfficeClaim: claim('sourced','Huaixin blev khagan 795, enligt Mackerras.',['d3-mackerras']),
      contextSv: 'Juldagen år 800. Huaixin är khagan över uigurerna sedan 795 och har Ordu-Baliq som säte. Ordu-Baliq visas på kartan som markör, utan ritat område.',
      contextSourceIds: ['d3-mackerras','d3-dai-capital','d3-tgn-8711890'],
      ...courtFaith('Ordu-Baliq'),
      successionNoteSv: `${ELECTIVE_RULE_SV} Källorna ger ingen tronföljdsregel för khaganens hov år 800. Forskningen avvisar ett regelbundet råd som väljer efter förmåga.`,
      staffNameSv: 'Hovfolk i Ordu-Baliq',
    } },
];

// Map-only city-states: a seat marker each, no court and no ruler.
const mapOnly = (polityId,id,nameSv,coordinates,sourceId) => ({ id,nameSv,coordinates,polityId,regionId: 'physical-1199',placement: 'marker',sourceIds: [sourceId],noteSv: `${GETTY_SITE_SV} Platsen har inget spelbart hov.` });
export const SEAT_MARKER_MAP_ONLY_800 = [
  mapOnly('tikal','tikal-site','Tikal',[-89.65,17.3333],'tgn-tikal'),
  mapOnly('calakmul','calakmul-site','Calakmul',[-89.8105,18.1062],'tgn-calakmul'),
  mapOnly('palenque','palenque-site','Palenque',[-92.0167,17.65],'tgn-palenque'),
];

// The six seat-marker polity records. A record's sources are those of the research seat claim (Uyghur: u-form and u-seat).
const MAYA_NOTE_SV = 'Sätet är belagt som arkeologisk plats. Markören anger ingen statsgräns.';
const marker = (id,nameSv,sourceIds,kind,noteSv) => ({ id,nameSv,sourceIds,boundary: 'uncertain',kind,territory: { mode: 'seat-marker' },noteSv });
export const SEAT_MARKER_POLITIES_800 = [
  marker('copan','Copán',['tgn-copan'],'city-state',MAYA_NOTE_SV),
  marker('aguateca','Aguateca',['tgn-aguateca'],'city-state',MAYA_NOTE_SV),
  marker('uyghur-khaganate','Uiguriska khaganatet',['d3-kovalev','d3-cambridge-uighurs','d3-iranica-inscription','d3-mackerras','d3-dai-capital','d3-tgn-8711890','d3-getty-rights'],'confederation',
    'Ingen källa stöder kartans form för riket. Sätet Ordu-Baliq visas som markör utan ritat område.'),
  marker('tikal','Tikal',['tgn-tikal'],'city-state',MAYA_NOTE_SV),
  marker('calakmul','Calakmul',['tgn-calakmul'],'city-state',MAYA_NOTE_SV),
  marker('palenque','Palenque',['tgn-palenque'],'city-state',MAYA_NOTE_SV),
];
