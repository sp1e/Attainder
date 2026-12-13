import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import React from 'react';
import { transformSync } from 'esbuild';
import * as campaignSeed from '../runtime/campaignSeed.js';
import { coverageLineSv, historicalCampaignName, historicalStartOptionFromSummary, orderHistoricalStarts } from '../runtime/historicalStartOptions.js';
import * as startPicker from '../runtime/historicalStartPicker.js';
import * as playerTextModule from './Characters/playerText.js';
import * as seatPins from './startAtlas/seatPins.js';
import * as savedGameDates from './startAtlas/savedGameDates.js';
import { historicalStartSummary } from '../../server/historicalStartSummary.js';
import { buttonNamed, createHookDriver, findAll, settle, textOf } from './testing/hookDriver.js';

const bookmark = { scenarioId:'default', name:'John', date:'1200-12-31', label:'1200 e.Kr.', polities:[{id:'johns-realms',name:'Riket',families:[{id:'plantagenet',name:'Plantagenet'}]}] };
const compile = (file, loader) => transformSync(readFileSync(new URL(file,import.meta.url),'utf8'),{loader,format:'cjs',jsx:'transform'}).code;
function load(file, loader, modules, globals = {}) {
  const module = { exports:{} };
  vm.runInNewContext(compile(file,loader),{module,exports:module.exports,require:id=>{assert.ok(id in modules,`Unexpected import: ${id}`); return modules[id];},React,localStorage:{getItem:()=>null,setItem:()=>{}},...globals});
  return module.exports;
}
// A stand-in for the page translator and the window it announces on. `english` is what the native book
// would hold; `announce()` is the translator's "i18n:updated" event.
const createTranslatorStub = (english = {}) => {
  const listeners = new Set();
  return { english, listeners,
    module: { nativeReading: text => english[text] ?? text },
    window: { addEventListener:(name,listener)=>{ if (name==='i18n:updated') listeners.add(listener); }, removeEventListener:(_name,listener)=>listeners.delete(listener) },
    announce: () => listeners.forEach(listener => listener()) };
};
const none = { default:()=>null, __esModule:true };
// A stand-in that draws nothing and keeps the props it was last drawn with, for the map and the time strip.
const recorder = (props, name) => ({ default: given => { props[name] = given; return null; }, __esModule:true });
// The screen with its real picker and Fortsätt parts; the map and the time strip record their props.
// `card.drawn` holds those props.
const loadCard = (driver, modules, translator = createTranslatorStub(), globals = {}) => {
  const drawn = {};
  const updatesModule = load('../runtime/useTranslatorUpdates.js','js',{react:driver.react,'./translator.js':translator.module},{window:translator.window});
  const card = load('./DynastyStartCard.jsx','jsx',{
    '../runtime/i18n.js':{LANGUAGES:[{code:'en',name:'English',native:'English'},{code:'sv',name:'Swedish',native:'Svenska'}],getStoredLanguage:()=>'sv',languageDisplayName:code=>code,enterLanguage:async()=>{}},
    '../runtime/debugLog.js':{logSettingChange:()=>{}},
    react:driver.react, './Characters/LocalModelConnect.jsx':none,
    './AI/providerConfig.js':{isFallbackListConfigured:()=>true}, './startAtlas/atlas.css':{}, './Characters/playerText.js':playerTextModule,
    './HistoricalStartPicker.jsx':load('./HistoricalStartPicker.jsx','jsx',{react:driver.react,'../runtime/historicalStartPicker.js':startPicker,
      '../runtime/useTranslatorUpdates.js':updatesModule,'./startAtlas/AtlasIcon.jsx':none}),
    '../runtime/historicalStartOptions.js':{coverageLineSv}, '../runtime/historicalStartPicker.js':startPicker, '../runtime/useTranslatorUpdates.js':updatesModule,
    './startAtlas/AtlasIcon.jsx':none, './startAtlas/AtlasMap.jsx':recorder(drawn,'map'), './startAtlas/AtlasTimeline.jsx':recorder(drawn,'timeline'),
    './startAtlas/AtlasSavedGames.jsx':load('./startAtlas/AtlasSavedGames.jsx','jsx',{react:driver.react,'./AtlasIcon.jsx':none,'./savedGameDates.js':savedGameDates,
      '../../runtime/backToClose.js':{useBackToClose:(open,onClose)=>{ drawn.back=[...(drawn.back??[]),{open,onClose}]; }}}), './startAtlas/seatPins.js':seatPins,
    ...modules,
  },globals);
  return { default: card.default, DYNASTY_DIFFICULTIES: card.DYNASTY_DIFFICULTIES, drawn };
};
// The four shipped starts as the option loader returns them; John installs as `default`.
const shippedOptions = () => orderHistoricalStarts(Object.entries({'charlemagne-800':'charlemagne-800',default:'john-1200','egypt-3000bc':'egypt-3000bc','world-1500':'world-1500'}).map(([scenarioId,folder]) => {
  const pkg=JSON.parse(readFileSync(new URL(`../../server/seed/historical/${folder}/scenario.json`,import.meta.url),'utf8'));
  return historicalStartOptionFromSummary(scenarioId,historicalStartSummary({meta:pkg.scenario,data:pkg.data}));
}));
const startRows = tree => findAll(tree,n=>n.props?.role==='radio' && n.props['data-start-key']);
const searchField = tree => findAll(tree,n=>n.type==='input' && n.props.id==='historical-search')[0];
// A row's lines: the realm (and its kind), then the start and the ruler.
const rowName = row => textOf(findAll(row,n=>n.props?.className==='atlas-row-name')[0]);
const rowSub = row => textOf(findAll(row,n=>n.props?.className==='atlas-row-sub')[0]);
const difficultyButton = (tree,id) => findAll(tree,n=>n.props?.['data-difficulty']===id)[0];

test('the start card sends the selected historical bookmark, identity and difficulty', async () => {
  const driver=createHookDriver(), started=[];
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async o=>started.push(o)}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  assert.equal(difficultyButton(tree,'normal').props['aria-checked'],true,'Normal is the default');
  difficultyButton(tree,'hard').props.onClick();
  tree=render(); assert.equal(difficultyButton(tree,'hard').props['aria-checked'],true);
  assert.deepEqual(findAll(tree,n=>n.props?.['data-difficulty']).map(textOf),['Lätt','Normal','Svår']);
  await buttonNamed(tree,'Starta som riket').props.onClick();
  assert.deepEqual(JSON.parse(JSON.stringify(started)),[{option:bookmark,mode:'realm',seed:'',difficulty:'hard',scenarioId:'default',date:'1200-12-31',polityId:'johns-realms'}]);
  assert.deepEqual(JSON.parse(JSON.stringify(card.DYNASTY_DIFFICULTIES)),[['easy','Lätt'],['normal','Normal'],['hard','Svår']]);
});

test('the start screen is named Attainder and names the supported start range', async () => {
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  assert.equal(tree.props['aria-label'],'Attainder: historiska dynastier, 3300 f.Kr.–1530 e.Kr.');
  assert.deepEqual(findAll(tree,n=>n.type==='h1').map(textOf),['Attainder']);
  assert.ok(!textOf(tree).includes('Open Historia'));
  assert.doesNotMatch(readFileSync(new URL('./DynastyStartCard.jsx',import.meta.url),'utf8'),/Open Historia/);
});

test('the start card offers the other language beside the theme switch, in that language', async () => {
  const entered=[], logged=[]; let language='en';
  const i18n={LANGUAGES:[{code:'en',name:'English',native:'English'},{code:'sv',name:'Swedish',native:'Svenska'}],getStoredLanguage:()=>language,
    languageDisplayName:code=>({en:'English',sv:'Swedish'})[code],enterLanguage:async code=>{entered.push(code);}};
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}},
    '../runtime/i18n.js':i18n,'../runtime/debugLog.js':{logSettingChange:(label,value)=>logged.push([label,value])}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle();
  // A device that reads English (the first language) is offered Swedish, written as Swedes write it.
  let button=buttonNamed(render(),'Svenska');
  assert.equal(button.props.lang,'sv');
  assert.equal(button.props['data-no-translate'],true,'the page translator leaves the name as written');
  const tools=findAll(render(),n=>n.props?.className==='atlas-topbar')[0];
  const languages=findAll(tools,n=>n.props?.role==='group' && n.props['aria-label']==='Språk')[0];
  assert.deepEqual(findAll(languages,n=>n.type==='button').map(b=>[textOf(b),b.props['aria-pressed']]),[['Svenska',false],['English',true]]);
  assert.equal(findAll(tools,n=>n.props?.['aria-label']==='Växla mellan ljust och mörkt tema').length,1,'the theme switch is beside it');
  await button.props.onClick();
  // enterLanguage stores the choice and starts the page again in it (i18nFirstLanguage.test.js).
  assert.deepEqual(entered,['sv']); assert.deepEqual(logged,[['UI language','Swedish']]);
  // A device that reads Swedish is offered English; any other language is offered Swedish, the card's own.
  language='sv'; assert.equal(buttonNamed(render(),'English').props.lang,'en');
  language='de'; assert.equal(buttonNamed(render(),'Svenska').props.lang,'sv');
});

test('orchestrator creates once with the selected historical options before activation', async () => {
  const calls=[];
  const library={ensureLibraryCatalog:async()=>({scenarios:[{id:'default',historicalStart:{}}]}),
    loadScenarioDetails:async()=>({}), downloadScenarioJsonAsset:async()=>({}),
    createGame:async request=>{calls.push(['create',request]);return {game:{id:'game-1'}};},
    activateGame:async id=>calls.push(['activate',id])};
  const mod=load('../runtime/startDynastyCampaign.js','js',{'./library.js':library,'./campaignSeed.js':campaignSeed,'./characterLanguage.js':{characterLanguage:()=>'Swedish'},'./historicalStartOptions.js':{offersHistoricalStart:()=>true,historicalStartOptionFromSummary:()=>bookmark,orderHistoricalStarts,historicalCampaignName}});
  await mod.startDynastyCampaign({scenarioId:'default',date:bookmark.date,polityId:'johns-realms',mode:'family',familyId:'plantagenet',seed:7,difficulty:'hard'});
  assert.deepEqual(calls.map(c=>c[0]),['create','activate']);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][1].historicalStart)),{date:'1200-12-31',polityId:'johns-realms',mode:'family',familyId:'plantagenet',seed:7,difficulty:'hard'});
  assert.equal(calls[0][1].gamePatch.difficulty,'hard'); assert.equal(calls[1][1],'game-1');
});

test('the start card preselects the first start of the ordered catalog', async () => {
  const driver=createHookDriver(), started=[];
  const karl={ scenarioId:'charlemagne-800', name:'Karl', date:'0800-12-25', label:'800 e.Kr.', polities:[{id:'carolingian-realm',name:'Karls rike',families:[{id:'generated-house-1',name:'Hus'}]}] };
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[karl,bookmark],startDynastyCampaign:async o=>started.push(o)}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  assert.deepEqual(startRows(tree).filter(r=>r.props['aria-checked']).map(r=>r.props['data-start-key']),['charlemagne-800/carolingian-realm']);
  await buttonNamed(tree,'Starta som riket').props.onClick();
  assert.equal(started[0].scenarioId,'charlemagne-800'); assert.equal(started[0].date,'0800-12-25'); assert.equal(started[0].polityId,'carolingian-realm');
});

test('the start card lists the shipped starts under start and region headings with a search field', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  const label=findAll(tree,n=>n.type==='label' && n.props.htmlFor==='historical-search');
  assert.equal(label.length,1); assert.equal(textOf(label[0]),'Sök rike, härskare eller tid'); assert.ok(searchField(tree));
  const list=findAll(tree,n=>n.props?.className==='atlas-list')[0];
  assert.deepEqual(findAll(list,n=>n.type==='h2').map(h=>h.props.children.map(textOf)),[['Cirka 3000 f.Kr.','Bronsålder'],['800 e.Kr.','Tidig medeltid'],['1200 e.Kr.','Högmedeltid'],['1500 e.Kr.','Senmedeltid']]);
  assert.deepEqual(findAll(list,n=>n.type==='h3').map(textOf),['Mellanöstern och Nordafrika','Europa','Mellanöstern och Nordafrika','Centralasien','Östasien','Amerika','Europa','Mellanöstern och Nordafrika','Sydostasien','Amerika']);
  assert.equal(startRows(tree).length,20);
  const papal=startRows(tree).find(r=>r.props['data-start-key']==='charlemagne-800/papal-states');
  assert.equal(rowName(papal),'Kyrkostaten');
  assert.ok(rowSub(papal).startsWith('800 e.Kr. · Leo III'));
  // One radio group per region under a start, named by both headings; the headings stand outside the groups.
  const groups=findAll(list,n=>n.props?.role==='radiogroup');
  assert.equal(groups.length,10);
  assert.ok(groups.every(g=>/^atlas-start-\S+-heading atlas-start-\S+$/.test(g.props['aria-labelledby'])));
  assert.ok(groups.every(g=>findAll(g.props.children,n=>n.type==='h2'||n.type==='h3').length===0));
  assert.equal(groups.flatMap(startRows).length,20);
});

test('a row names the polity kind after the start, and a state row names none', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const karl=options.find(o=>o.scenarioId==='charlemagne-800');
  const city={...karl,scenarioId:'city',polities:[{...karl.polities[1],id:'venice',name:'Venedig',kind:'city-state'}]};
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[...options,city],startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  const row=key=>startRows(tree).find(r=>r.props['data-start-key']===key);
  assert.equal(rowName(row('city/venice')),'Venedig · stadsstat');
  assert.equal(rowSub(row('city/venice')).split(' · ')[0],'800 e.Kr.');
  assert.equal(rowName(row('charlemagne-800/papal-states')),'Kyrkostaten');
});

test('typing in the search field filters the rows and shows an empty state', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  searchField(tree).props.onChange({target:{value:'leo'}}); tree=render();
  assert.deepEqual(startRows(tree).map(r=>r.props['data-start-key']),['charlemagne-800/papal-states']);
  assert.equal(findAll(tree,n=>n.type==='p' && textOf(n)==='Inga starter matchar sökningen.').length,0);
  searchField(tree).props.onChange({target:{value:'zzz'}}); tree=render();
  assert.equal(startRows(tree).length,0);
  assert.equal(findAll(tree,n=>n.type==='p' && textOf(n)==='Inga starter matchar sökningen.').length,1);
});

// English mode: the rows read English on the page, so a search typed in English must find them, also when
// the native book arrives after the picker is on screen.
test('the search finds a row by what the page shows for it, and follows the translator when its book arrives', async () => {
  const base=createHookDriver(), options=shippedOptions(), translator=createTranslatorStub();
  // Counts state changes, which is what makes React draw the picker again.
  let stateChanges=0;
  const useState=initial=>{ const [value,set]=base.react.useState(initial); return [value,next=>{ stateChanges+=1; set(next); }]; };
  const driver={...base,react:{...base.react,useState}};
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}},translator);
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  assert.equal(translator.listeners.size,1,'the picker listens for i18n:updated, once');
  searchField(tree).props.onChange({target:{value:'Papal'}}); tree=render();
  assert.equal(startRows(tree).length,0,'the book has not arrived: only the Swedish is searched');
  assert.equal(translator.listeners.size,1,'and a new render adds no second listener');

  translator.english.Kyrkostaten='Papal States';
  const before=stateChanges;
  translator.announce();
  assert.equal(stateChanges,before+1,'the announcement changes state, so the picker is drawn again');
  tree=render();
  assert.deepEqual(startRows(tree).map(r=>r.props['data-start-key']),['charlemagne-800/papal-states']);
  assert.equal(rowName(startRows(tree)[0]),'Kyrkostaten','the row renders its source text; the page translator swaps it');
  searchField(tree).props.onChange({target:{value:'kyrko'}}); tree=render();
  assert.deepEqual(startRows(tree).map(r=>r.props['data-start-key']),['charlemagne-800/papal-states'],'the Swedish name still matches');
});

test('choosing Kyrkostaten starts the papal court from the Charlemagne start', async () => {
  const driver=createHookDriver(), started=[], options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const onStart=async o=>started.push(o);
  const render=()=>driver.render(React.createElement(card.default,{onStart}));
  render(); await settle(); let tree=render();
  searchField(tree).props.onChange({target:{value:'Kyrkostaten '}}); tree=render();
  startRows(tree)[0].props.onClick(); tree=render();
  assert.deepEqual(startRows(tree).map(r=>r.props['aria-checked']),[true]);
  await buttonNamed(tree,'Starta som riket').props.onClick();
  const charlemagne=options.find(o=>o.scenarioId==='charlemagne-800');
  assert.equal(started.length,1); assert.equal(started[0].option,charlemagne);
  assert.equal(started[0].scenarioId,'charlemagne-800'); assert.equal(started[0].polityId,'papal-states'); assert.equal(started[0].date,'0800-12-25');
  assert.equal(startRows(render()).length,1,'the search stays after a choice');
});

test('the card shows the chosen polity text and falls back to the start text without one', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const charlemagne=options.find(o=>o.scenarioId==='charlemagne-800'), john=options.find(o=>o.scenarioId==='default');
  charlemagne.polities.find(p=>p.id==='carolingian-realm').context='Karl övervintrar i Rom.';
  // Every AD 800 court ships a start text; Kyrkostaten loses its own here to show the fallback.
  charlemagne.polities.find(p=>p.id==='papal-states').context=null;
  const byzantium=charlemagne.polities.find(p=>p.id==='byzantine-empire');
  assert.ok(byzantium.context.startsWith('Eirene '));
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  const detail=tree=>textOf(findAll(tree,n=>n.props?.className==='atlas-context')[0]);
  const choose=(tree,key)=>startRows(tree).find(r=>r.props['data-start-key']===key).props.onClick();
  render(); await settle(); let tree=render();
  assert.equal(detail(tree),'Karl övervintrar i Rom.');
  choose(tree,'charlemagne-800/papal-states'); tree=render();
  assert.equal(detail(tree),charlemagne.context,'a polity without text shows the start text');
  choose(tree,'charlemagne-800/byzantine-empire'); tree=render();
  assert.equal(detail(tree),byzantium.context,'a dossier court shows its own text');
  choose(tree,'default/johns-realms'); tree=render();
  const johnsRealms=john.polities.find(p=>p.id==='johns-realms').context;
  assert.ok(johnsRealms.startsWith('Johan av England ') && johnsRealms!==john.context);
  assert.equal(detail(tree),johnsRealms,'the court of Johns riken shows its own text');
  choose(tree,'charlemagne-800/carolingian-realm'); tree=render();
  assert.equal(detail(tree),'Karl övervintrar i Rom.');
});

test('the sources block says what the chosen start covers', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  const sources=tree=>findAll(tree,n=>n.type==='details' && findAll(n,c=>c.type==='summary' && textOf(c)==='Källor och osäkerhet').length)[0];
  const paragraphs=tree=>findAll(sources(tree),n=>n.type==='p').map(textOf);
  render(); await settle(); let tree=render();
  startRows(tree).find(r=>r.props['data-start-key']==='default/johns-realms').props.onClick(); tree=render();
  assert.ok(paragraphs(tree).includes('Spelbara riken i starten: 4. På kartan utan spelbart hov: Västra Xia, Chimú. Kartområden utan granskad ägare: 280.'));
  startRows(tree).find(r=>r.props['data-start-key']==='charlemagne-800/carolingian-realm').props.onClick(); tree=render();
  assert.ok(paragraphs(tree).includes('Spelbara riken i starten: 13. Av dem har 3 bara ett säte på kartan. På kartan utan spelbart hov: Tikal, Calakmul, Palenque. Kartområden utan granskad ägare: 214.'));
  // The chosen court's note on what the game simplifies follows the coverage line and changes with the court.
  const noteOf=(scenarioId,polityId)=>options.find(o=>o.scenarioId===scenarioId).polities.find(p=>p.id===polityId).mechanicsNote;
  for (const key of ['world-1500/aztec-empire','world-1500/inca-empire','charlemagne-800/byzantine-empire']) {
    startRows(tree).find(r=>r.props['data-start-key']===key).props.onClick(); tree=render();
    const note=noteOf(...key.split('/')), shown=paragraphs(tree);
    assert.ok(note.length>50,key);
    assert.equal(shown[shown.indexOf(note)-1].startsWith('Spelbara riken i starten:'),true,key);
    assert.equal(shown.filter(text=>text===note).length,1,key);
  }
  assert.notEqual(noteOf('world-1500','aztec-empire'),noteOf('world-1500','inca-empire'));
});

test('a court without a mechanics note adds no paragraph to the sources block', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  for (const polity of options.find(o=>o.scenarioId==='egypt-3000bc').polities) polity.mechanicsNote=null;
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  const sources=tree=>findAll(tree,n=>n.type==='details' && findAll(n,c=>c.type==='summary' && textOf(c)==='Källor och osäkerhet').length)[0];
  render(); await settle(); let tree=render();
  startRows(tree).find(r=>r.props['data-start-key']==='egypt-3000bc/egypt-early-dynastic').props.onClick(); tree=render();
  assert.equal(findAll(sources(tree),n=>n.type==='p').length,4);
});

test('a choice the search hides is named under the list and still starts', async () => {
  const driver=createHookDriver(), started=[], options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{onStart:async o=>started.push(o)}));
  render(); await settle(); let tree=render();
  const hiddenLine=()=>findAll(tree,n=>n.type==='p' && textOf(n).startsWith('Vald start:')).map(textOf);
  startRows(tree).find(r=>r.props['data-start-key']==='charlemagne-800/papal-states').props.onClick(); tree=render();
  assert.deepEqual(hiddenLine(),[],'a visible choice needs no line');
  searchField(tree).props.onChange({target:{value:'egypt'}}); tree=render();
  assert.deepEqual(hiddenLine(),['Vald start: Kyrkostaten · 800 e.Kr.']);
  searchField(tree).props.onChange({target:{value:'zzz'}}); tree=render();
  assert.deepEqual(hiddenLine(),['Vald start: Kyrkostaten · 800 e.Kr.']);
  const start=buttonNamed(tree,'Starta som riket'); assert.equal(start.props.disabled,false);
  await start.props.onClick();
  assert.equal(started[0].scenarioId,'charlemagne-800'); assert.equal(started[0].polityId,'papal-states');
  searchField(tree).props.onChange({target:{value:''}}); tree=render();
  assert.deepEqual(hiddenLine(),[]);
});

test('choosing the chosen start again keeps the family picked in family mode', async () => {
  const driver=createHookDriver(), started=[], options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{onStart:async o=>started.push(o)}));
  render(); await settle(); let tree=render();
  const families=options[0].polities[0].families.map(f=>f.id);
  assert.ok(families.length>=2); const picked=families[1];
  findAll(tree,n=>n.props?.['data-mode']==='family')[0].props.onClick(); tree=render();
  const chips=()=>findAll(findAll(tree,n=>n.props?.id==='historical-family')[0],n=>n.props?.['data-family-id']);
  const pickedFamily=()=>chips().filter(c=>c.props['aria-checked']).map(c=>c.props['data-family-id']);
  assert.deepEqual(chips().map(c=>c.props['data-family-id']),families,'one chip a family');
  chips().find(c=>c.props['data-family-id']===picked).props.onClick(); tree=render();
  assert.deepEqual(pickedFamily(),[picked]);
  startRows(tree).find(r=>r.props['aria-checked']).props.onClick(); tree=render();
  assert.deepEqual(pickedFamily(),[picked],'a click on the chosen row');
  searchField(tree).props.onChange({target:{value:'karl den store'}}); tree=render();
  assert.equal(startRows(tree).length,1);
  findAll(tree,n=>n.props?.className==='atlas-list')[0].props.onKeyDown({key:'ArrowDown',preventDefault(){},currentTarget:{querySelector:()=>null}});
  tree=render(); assert.deepEqual(pickedFamily(),[picked],'an arrow key on the only shown row');
  await buttonNamed(tree,'Starta som familjen').props.onClick();
  assert.equal(started[0].polityId,'carolingian-realm'); assert.equal(started[0].familyId,picked);
});

test('arrow keys move the chosen start with a roving tab stop', async () => {
  const driver=createHookDriver(), options=shippedOptions(), focused=[];
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  const group=()=>findAll(tree,n=>n.props?.className==='atlas-list')[0];
  const press=key=>group().props.onKeyDown({key,preventDefault(){},currentTarget:{querySelector:sel=>({focus:()=>focused.push(sel)})}});
  const checked=()=>startRows(tree).filter(r=>r.props['aria-checked']).map(r=>r.props['data-start-key']);
  const tabStops=()=>startRows(tree).filter(r=>r.props.tabIndex===0).map(r=>r.props['data-start-key']);
  assert.deepEqual(tabStops(),checked());
  // Rows follow the list: the starts by date, so Egypt comes first; in 800 Europa sorts Kungariket Asturien after Karls rike; 1500 ends with Inkariket.
  press('ArrowDown'); tree=render(); assert.deepEqual(checked(),['charlemagne-800/kingdom-of-asturias']); assert.deepEqual(tabStops(),checked());
  assert.ok(focused.at(-1).includes('charlemagne-800/kingdom-of-asturias'));
  press('End'); tree=render(); assert.deepEqual(checked(),['world-1500/inca-empire']);
  press('ArrowDown'); tree=render(); assert.deepEqual(checked(),['egypt-3000bc/egypt-early-dynastic'],'the last row wraps to the first');
  press('ArrowUp'); tree=render(); assert.deepEqual(checked(),['world-1500/inca-empire']);
  press('Home'); tree=render(); assert.deepEqual(checked(),['egypt-3000bc/egypt-early-dynastic']);
  searchField(tree).props.onChange({target:{value:'egypt'}}); tree=render();
  assert.deepEqual(tabStops(),['egypt-3000bc/egypt-early-dynastic'],'a filtered list keeps one tab stop');
});

test('a start with no chosen scenario takes Charlemagne from the four-start catalog', async () => {
  const calls=[];
  const library={ensureLibraryCatalog:async()=>({scenarios:['default','egypt-3000bc','charlemagne-800','world-1500'].map(id=>({id,historicalStart:{}}))}),
    loadScenarioDetails:async id=>({id}), downloadScenarioJsonAsset:async()=>({}),
    createGame:async request=>{calls.push(request);return {game:{id:'game-1'}};}, activateGame:async()=>{}};
  const historicalStartOptionFromSummary=id=>({scenarioId:id,name:id,date:'0800-12-25',polities:[{id:`${id}-realm`}]});
  const mod=load('../runtime/startDynastyCampaign.js','js',{'./library.js':library,'./campaignSeed.js':campaignSeed,'./characterLanguage.js':{characterLanguage:()=>'Swedish'},'./historicalStartOptions.js':{offersHistoricalStart:()=>true,historicalStartOptionFromSummary,orderHistoricalStarts,historicalCampaignName}});
  assert.deepEqual([...await mod.loadHistoricalStartOptions()].map(o=>o.scenarioId),['charlemagne-800','default','egypt-3000bc','world-1500']);
  await mod.startDynastyCampaign({});
  assert.equal(calls[0].scenarioId,'charlemagne-800'); assert.equal(calls[0].historicalStart.polityId,'charlemagne-800-realm');
});

// Runs `work` with console.warn captured, so the test can read what was kept from the player.
async function withWarnings(work) {
  const warnings=[], realWarn=console.warn;
  console.warn=(...args)=>warnings.push(args.join(' '));
  try { return { result: await work(), warnings }; } finally { console.warn=realWarn; }
}
const alertText = tree => findAll(tree,n=>n.props?.role==='alert').map(textOf).join(' | ');

test('a failed read of the starts shows a Swedish sentence, and a Swedish refusal as written', async () => {
  for (const [message, shown] of [['Failed to fetch','De historiska starterna kunde inte läsas. Försök igen.'],['Katalogen saknar historiska starter.','Katalogen saknar historiska starter.']]) {
    const driver=createHookDriver();
    const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>{throw new Error(message);},startDynastyCampaign:async()=>{}}});
    const render=()=>driver.render(React.createElement(card.default,{}));
    const { result: tree, warnings } = await withWarnings(async()=>{ render(); await settle(); return render(); });
    assert.equal(alertText(tree),shown,message);
    assert.equal(warnings.some(line=>line.includes('Failed to fetch')),message==='Failed to fetch','only the internal error goes to the log');
  }
});

test('a failed start shows a Swedish sentence, never the internal error, also when the library bar hands it over', async () => {
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{throw new Error('Request failed with status 503.');}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle();
  const { result: tree, warnings } = await withWarnings(async()=>{ await buttonNamed(render(),'Starta som riket').props.onClick(); return render(); });
  assert.equal(alertText(tree),'Kampanjen kunde inte startas.');
  assert.ok(warnings.some(line=>line.includes('status 503')));
  const refusing=createHookDriver();
  const refused=loadCard(refusing,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{throw new Error('Det finns inget giltigt historiskt scenario att starta.');}}});
  const draw=()=>refusing.render(React.createElement(refused.default,{}));
  draw(); await settle(); await buttonNamed(draw(),'Starta som riket').props.onClick();
  assert.equal(alertText(draw()),'Det finns inget giltigt historiskt scenario att starta.');
  const outer=createHookDriver();
  const handed=loadCard(outer,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}}});
  const { result: outerTree } = await withWarnings(async()=>{ const show=()=>outer.render(React.createElement(handed.default,{errorMessage:'Unexpected token < in JSON at position 0'})); show(); await settle(); return show(); });
  assert.equal(alertText(outerTree),'Kampanjen kunde inte startas.');
});

test('the card and its picker are marked as Swedish-native text, and the card no longer opts out of translation', () => {
  const card=readFileSync(new URL('./DynastyStartCard.jsx',import.meta.url),'utf8');
  assert.match(card,/<section className="atlas"[^>]* data-native-text>/);
  assert.doesNotMatch(card,/<section className="atlas"[^>]*data-no-translate/);
  // The language buttons name a language in that language; the era chip is split into letters and the realm heading
  // into name and parenthesis, so both are read through the native book first; the seat is written per language.
  assert.equal(card.match(/data-no-translate/g).length,4,'the language buttons, the era chip, the realm heading and the seat');
  assert.match(readFileSync(new URL('./HistoricalStartPicker.jsx',import.meta.url),'utf8'),/return <div className="historical-start-picker" data-native-text>/);
});

test('a press on a start in the time strip chooses its first realm, and clears the search only when that start has no hit', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  const strip=()=>card.drawn.timeline;
  assert.deepEqual(JSON.parse(JSON.stringify(strip().starts.map(s=>[s.scenarioId,s.label,s.count]))),[['egypt-3000bc','Cirka 3000 f.Kr.',1],['charlemagne-800','800 e.Kr.',13],['default','1200 e.Kr.',4],['world-1500','1500 e.Kr.',2]]);
  assert.equal(strip().value,'charlemagne-800');
  searchField(tree).props.onChange({target:{value:'leo'}}); tree=render();
  strip().onChoose('charlemagne-800'); tree=render();
  assert.equal(card.drawn.map.selectedKey,'charlemagne-800/carolingian-realm','the chosen start keeps its realm');
  assert.equal(searchField(tree).props.value,'leo','a start with a hit keeps the search');
  strip().onChoose('world-1500'); tree=render();
  assert.equal(strip().value,'world-1500');
  assert.deepEqual(startRows(tree).filter(r=>r.props['aria-checked']).map(r=>r.props['data-start-key']),['world-1500/aztec-empire']);
  assert.equal(searchField(tree).props.value,'');
  strip().onChoose('world-1500'); tree=render();
  assert.equal(strip().value,'world-1500','the chosen start again keeps its realm');
});

test('the map pins every realm, lights the chosen start, and follows the search', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  const map=()=>card.drawn.map;
  const active=()=>map().pins.filter(p=>p.active).map(p=>p.key);
  assert.equal(map().pins.length,20);
  assert.equal(map().selectedKey,'charlemagne-800/carolingian-realm');
  assert.equal(active().length,13); assert.ok(active().every(key=>key.startsWith('charlemagne-800/')));
  assert.equal(map().pins.find(p=>p.key==='charlemagne-800/papal-states').pin.ort,'Rom');
  const papalRow=()=>startRows(tree).find(r=>r.props['data-start-key']==='charlemagne-800/papal-states');
  papalRow().props.onFocus(); tree=render();
  assert.equal(map().hoverKey,'charlemagne-800/papal-states','keyboard focus on a row lights its pin');
  papalRow().props.onBlur(); tree=render();
  assert.equal(map().hoverKey,null);
  searchField(tree).props.onChange({target:{value:'leo'}}); tree=render();
  assert.deepEqual(active(),['charlemagne-800/papal-states']);
  assert.equal(map().pins.filter(p=>p.hidden).length,19,'the pins the search leaves out are hidden');
  map().onChoose('charlemagne-800/papal-states'); tree=render();
  assert.equal(map().selectedKey,'charlemagne-800/papal-states','a pin chooses its realm');
  assert.deepEqual(startRows(tree).filter(r=>r.props['aria-checked']).map(r=>r.props['data-start-key']),['charlemagne-800/papal-states']);
});

test('without a connected model the start button is off and says why', async () => {
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}},
    './AI/providerConfig.js':{isFallbackListConfigured:()=>false}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  assert.equal(buttonNamed(tree,'Starta som riket').props.disabled,true);
  assert.deepEqual(findAll(tree,n=>n.props?.className==='atlas-why').map(textOf),['Anslut Claude Code eller Codex för att starta.']);
});

// Fortsätt: the library bar's games, with its actions handed back.
const savedGame = (id, extra = {}) => ({ id, name:`Spel ${id}`, scenarioName:'Karl', country:'papal-states', currentDate:'0801-03-02', round:3, pendingActions:1, eventCount:2,
  lastPlayedAt:'2026-12-01T10:00:00.000Z', playCount:1, archived:false, ...extra });
const continueTab = tree => findAll(tree,n=>n.props?.role==='tab' && textOf(n).startsWith('Fortsätt'))[0];
const gameRows = tree => findAll(tree,n=>n.props?.['data-game-id']);

test('Fortsätt lists the library games, shows the chosen one and hands its actions back', async () => {
  const calls=[];
  const a=savedGame('a'), b=savedGame('b',{name:'Spel b',playCount:9,country:'aztec-empire'}), old=savedGame('old',{archived:true});
  const library={ games:{lastPlayed:[a,b],mostPlayed:[b,a],archived:[old]}, loaded:true, activeGameId:'a', busy:false,
    onActivate:id=>calls.push(['play',id]), onArchive:game=>calls.push(['archive',game.id]), onEdit:id=>calls.push(['edit',id]),
    onClone:game=>calls.push(['clone',game.id]), onExport:async game=>calls.push(['export',game.id]), onImport:()=>calls.push(['import']), onRefresh:()=>calls.push(['refresh']) };
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{library}));
  render(); await settle(); let tree=render();
  assert.equal(textOf(continueTab(tree)),'Fortsätt2','the tab counts the games on the shelf');
  continueTab(tree).props.onClick(); tree=render();
  assert.deepEqual(gameRows(tree).map(r=>r.props['data-game-id']),['a','b','old']);
  assert.deepEqual(findAll(tree,n=>n.type==='h2' && textOf(n).startsWith('Arkiverade')).map(textOf),['Arkiverade (1)']);
  assert.equal(textOf(findAll(tree,n=>n.props?.className==='atlas-realm')[0]),'Spel a');
  assert.deepEqual(JSON.parse(JSON.stringify(card.drawn.map.pins.map(p=>[p.key,p.active]))),[['a',true],['b',true],['old',false]]);
  assert.equal(card.drawn.map.selectedKey,'a');
  await buttonNamed(tree,'Återgå till spelet').props.onClick();
  findAll(tree,n=>n.props?.role==='radio' && textOf(n)==='Mest spelade')[0].props.onClick(); tree=render();
  assert.deepEqual(gameRows(tree).map(r=>r.props['data-game-id']),['b','a','old']);
  gameRows(tree).find(r=>r.props['data-game-id']==='b').props.onClick(); tree=render();
  assert.equal(textOf(findAll(tree,n=>n.props?.className==='atlas-realm')[0]),'Spel b');
  await buttonNamed(tree,'Spela').props.onClick();
  buttonNamed(tree,'Arkivera').props.onClick();
  findAll(tree,n=>n.props?.['aria-haspopup']==='menu')[0].props.onClick(); tree=render();
  buttonNamed(tree,'Klona').props.onClick(); tree=render();
  findAll(tree,n=>n.props?.['aria-haspopup']==='menu')[0].props.onClick(); tree=render();
  await buttonNamed(tree,'Exportera').props.onClick(); tree=render();
  // On a touch device Back closes the open menu: the menu registers with useBackToClose while it is open.
  assert.equal(card.drawn.back.at(-1).open,false);
  findAll(tree,n=>n.props?.['aria-haspopup']==='menu')[0].props.onClick(); tree=render();
  assert.equal(card.drawn.back.at(-1).open,true);
  card.drawn.back.at(-1).onClose(); tree=render();
  assert.equal(findAll(tree,n=>n.props?.role==='menu').length,0,'Back closed the menu');
  assert.equal(card.drawn.back.at(-1).open,false);
  gameRows(tree).find(r=>r.props['data-game-id']==='old').props.onClick(); tree=render();
  buttonNamed(tree,'Avarkivera').props.onClick();
  buttonNamed(tree,'Importera spel').props.onClick(); buttonNamed(tree,'Uppdatera').props.onClick();
  assert.deepEqual(calls,[['play','a'],['play','b'],['archive','b'],['clone','b'],['export','b'],['archive','old'],['import'],['refresh']]);
});

test('Fortsätt with an empty library says so and leads to a new campaign', async () => {
  const driver=createHookDriver();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>[bookmark],startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{library:{games:{lastPlayed:[],mostPlayed:[],archived:[]},loaded:true}}));
  render(); await settle(); let tree=render();
  assert.equal(textOf(continueTab(tree)),'Fortsätt','no count without games');
  continueTab(tree).props.onClick(); tree=render();
  const empty=findAll(findAll(tree,n=>n.props?.className==='atlas-rail')[0],n=>n.props?.className==='atlas-none')[0];
  assert.ok(textOf(empty).startsWith('Du har inga sparade spel än.'));
  assert.equal(gameRows(tree).length,0);
  findAll(empty,n=>n.type==='button')[0].props.onClick(); tree=render();
  assert.equal(textOf(findAll(tree,n=>n.props?.role==='tab' && n.props['aria-selected'])[0]),'Ny kampanj');
  assert.equal(startRows(tree).length,1);
});

test('the detail names the realm, its parenthesis apart, its region and its seat', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); const tree=render();
  const heading=findAll(tree,n=>n.type==='h2' && n.props.className==='atlas-realm')[0];
  assert.equal(heading.props.children[0],'Karls rike');
  assert.equal(textOf(findAll(heading,n=>n.props?.className==='atlas-realm-aside')[0]),'(karolingiska riket)');
  const meta=findAll(tree,n=>n.props?.className==='atlas-meta')[0];
  assert.match(textOf(meta),/Europa/);
  assert.equal(textOf(findAll(meta,n=>n.props?.className==='atlas-seat')[0]),'Säte Aachen');
  const chip=findAll(meta,n=>n.props?.className==='atlas-era-chip atlas-num')[0];
  assert.equal(textOf(findAll(chip,n=>n.props?.className==='atlas-vh')[0]),'800 e.Kr.','the era chip is read whole');
  assert.ok(findAll(chip,n=>n.type==='span' && n.props.style).every(n=>n.props['aria-hidden']==='true'));
});

test('the family chips keep one tab stop and follow the arrow keys', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  findAll(tree,n=>n.props?.['data-mode']==='family')[0].props.onClick(); tree=render();
  const group=()=>findAll(tree,n=>n.props?.id==='historical-family')[0];
  const chips=()=>findAll(group(),n=>n.props?.['data-family-id']);
  const families=chips().map(c=>c.props['data-family-id']);
  assert.ok(families.length>=2);
  const stops=()=>chips().filter(c=>c.props.tabIndex===0).map(c=>c.props['data-family-id']);
  const checked=()=>chips().filter(c=>c.props['aria-checked']).map(c=>c.props['data-family-id']);
  assert.deepEqual(stops(),[families[0]]); assert.deepEqual(checked(),[families[0]]);
  group().props.onKeyDown({key:'ArrowRight',preventDefault(){},currentTarget:{querySelector:()=>null}}); tree=render();
  assert.deepEqual(checked(),[families[1]]); assert.deepEqual(stops(),[families[1]]);
  group().props.onKeyDown({key:'Home',preventDefault(){},currentTarget:{querySelector:()=>null}}); tree=render();
  assert.deepEqual(checked(),[families[0]]);
});

test('the rail tabs are a tab list over one tab panel and follow the arrow keys', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{}));
  render(); await settle(); let tree=render();
  const tabs=()=>findAll(tree,n=>n.props?.role==='tab');
  const panel=()=>findAll(tree,n=>n.props?.role==='tabpanel')[0];
  assert.ok(tabs().every(t=>t.props['aria-controls']==='atlas-rail-panel'));
  assert.deepEqual(tabs().map(t=>t.props.tabIndex),[0,-1]);
  assert.equal(panel().props['aria-labelledby'],'atlas-tab-new');
  findAll(tree,n=>n.props?.role==='tablist')[0].props.onKeyDown({key:'ArrowRight',preventDefault(){}}); tree=render();
  assert.deepEqual(tabs().map(t=>t.props['aria-selected']),[false,true]);
  assert.deepEqual(tabs().map(t=>t.props.tabIndex),[-1,0]);
  assert.equal(panel().props['aria-labelledby'],'atlas-tab-continue');
});

test('while the campaign is being made, the pins, the strip and every choice are off', async () => {
  const driver=createHookDriver(), options=shippedOptions();
  const card=loadCard(driver,{'../runtime/startDynastyCampaign.js':{loadHistoricalStartOptions:async()=>options,startDynastyCampaign:async()=>{}}});
  const render=()=>driver.render(React.createElement(card.default,{onStart:()=>new Promise(()=>{})}));
  render(); await settle(); let tree=render();
  buttonNamed(tree,'Starta som riket').props.onClick(); tree=render();
  assert.equal(card.drawn.map.disabled,true); assert.equal(card.drawn.timeline.disabled,true);
  card.drawn.map.onChoose('charlemagne-800/papal-states'); card.drawn.timeline.onChoose('world-1500'); tree=render();
  assert.equal(card.drawn.map.selectedKey,'charlemagne-800/carolingian-realm');
  assert.ok(findAll(tree,n=>n.props?.['data-mode']).every(n=>n.props.disabled===true),'the mode buttons');
  assert.ok(findAll(tree,n=>n.props?.['data-difficulty']).every(n=>n.props.disabled===true),'the difficulty buttons');
  assert.ok(startRows(tree).every(r=>r.props.disabled===true),'the realm rows');
});
