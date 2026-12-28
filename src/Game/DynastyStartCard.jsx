import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import LocalModelConnect from './Characters/LocalModelConnect.jsx';
import { playerText } from './Characters/playerText.js';
import HistoricalStartPicker, { startGroupId } from './HistoricalStartPicker.jsx';
import { loadHistoricalStartOptions, startDynastyCampaign } from '../runtime/startDynastyCampaign.js';
import { coverageLineSv } from '../runtime/historicalStartOptions.js';
import { groupStartRowsByStart, historicalStartRows } from '../runtime/historicalStartPicker.js';
import { readNative, useTranslatorUpdates } from '../runtime/useTranslatorUpdates.js';
import { isFallbackListConfigured } from './AI/providerConfig.js';
import { LANGUAGES, enterLanguage, getStoredLanguage, languageDisplayName } from '../runtime/i18n.js';
import { logSettingChange } from '../runtime/debugLog.js';
import AtlasIcon from './startAtlas/AtlasIcon.jsx';
import AtlasMap from './startAtlas/AtlasMap.jsx';
import AtlasTimeline from './startAtlas/AtlasTimeline.jsx';
import { SavedGameDetail, SavedGameFooter, SavedGamesRail, SavedGamesStrip } from './startAtlas/AtlasSavedGames.jsx';
import { seatName, seatPinFor } from './startAtlas/seatPins.js';
import './startAtlas/atlas.css';

// The Main Menu's start screen, "Atlas": the realms in a rail, the world as a dot map with the time strip under
// it, and the campaign panel on the right. Fortsätt shows the player's own games from the library bar.
// The character engine's difficulty ids (extensions.js DIFFICULTIES); the game's own difficulty is a separate setting.
// The library bar's scenario picker offers the same three.
export const DYNASTY_DIFFICULTIES = Object.freeze([['easy','Lätt'],['normal','Normal'],['hard','Svår']]);
// A refusal written in Swedish reaches the player; an internal English error is logged and gives one of these.
const OPTIONS_FAILED = 'De historiska starterna kunde inte läsas. Försök igen.';
const START_FAILED = 'Kampanjen kunde inte startas.';
const MODES = [['realm', 'Riket', 'Styr det valda riket genom nya härskare och dynastier. Kampanjen slutar om riket upplöses.'],
  ['family', 'Familjen', 'Följ den valda familjen även efter en förlorad tron. Förvalta egendom och bygg stöd för återkomst. Kampanjen slutar när familjen saknar en giltig fortsättning.']];
const SWITCH_LANGUAGES = ['sv', 'en'];
const NO_GAMES = Object.freeze({ lastPlayed: [], mostPlayed: [], archived: [] });
const EMPTY_LIBRARY = Object.freeze({ games: NO_GAMES, loaded: true });
const ignore = () => {};
const DARK_SCHEME = '(prefers-color-scheme: dark)';
const prefersDark = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(DARK_SCHEME).matches);
// Smooth scrolling unless the player has asked for less motion.
const scrollBehavior = () => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const NAV_KEYS = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
// The index the arrows, Home and End step to among `count` choices, wrapping at the ends.
const steppedIndex = (key, index, count) => {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const back = key === 'ArrowLeft' || key === 'ArrowUp';
  return (Math.max(index, 0) + (back ? count - 1 : 1)) % count;
};
// "Karls rike (karolingiska riket)" → the heading "Karls rike" and the aside "(karolingiska riket)".
const splitRealmName = name => {
  const match = /^(.*\S)\s*(\([^()]*\))$/.exec(name);
  return match ? [match[1], match[2]] : [name, ''];
};
const TABS = [['new', 'Ny kampanj'], ['continue', 'Fortsätt']];

// A radio group of buttons: the arrows, Home and End move the choice and the focus, and the
// pill behind the chosen one slides to it.
function Segmented({ label, items, value, onChange, disabled, dataKey }) {
  const index = Math.max(0, items.findIndex(([id]) => id === value));
  const onKeyDown = event => {
    if (disabled || !NAV_KEYS.includes(event.key)) return;
    event.preventDefault();
    const next = steppedIndex(event.key, index, items.length);
    onChange(items[next][0]); event.currentTarget.querySelector(`[${dataKey}="${items[next][0]}"]`)?.focus();
  };
  return <div className="atlas-seg" role="radiogroup" aria-label={label} style={{ '--n': items.length, '--i': index }} onKeyDown={onKeyDown}>
    <span className="atlas-seg-pill" aria-hidden="true" />
    {items.map(([id, text]) => <button key={id} type="button" role="radio" {...{ [dataKey]: id }} tabIndex={id === value ? 0 : -1} aria-checked={id === value}
      disabled={disabled} onClick={() => onChange(id)}>{text}</button>)}
  </div>;
}

// The era label, one span a character so the letters rise in turn. It is read through the native book
// first, since the page translator cannot read text split this way; a screen reader gets it whole.
const EraChip = ({ text, updates }) => {
  const shown = readNative(text, updates);
  return <span className="atlas-era-chip atlas-num" data-no-translate>
    <span className="atlas-vh">{shown}</span>
    {Array.from(shown).map((character, index) => <span key={index} style={{ '--c': index }} aria-hidden="true">{character}</span>)}
  </span>;
};

// The families of the chosen realm, a radio group with one tab stop like the segmented buttons.
function FamilyChips({ families, value, onChange, disabled }) {
  const index = families.findIndex(family => family.id === value);
  const onKeyDown = event => {
    if (disabled || !NAV_KEYS.includes(event.key) || families.length === 0) return;
    event.preventDefault();
    const next = families[steppedIndex(event.key, index, families.length)];
    onChange(next.id); event.currentTarget.querySelector(`[data-family-id="${next.id.replace(/["\\]/g, '\\$&')}"]`)?.focus();
  };
  const tabId = index >= 0 ? value : families[0]?.id;
  return <div className="atlas-chips" id="historical-family" role="radiogroup" aria-label="Familj" onKeyDown={onKeyDown}>{families.map(family =>
    <button key={family.id} type="button" role="radio" className="atlas-chip" data-family-id={family.id} aria-checked={family.id === value}
      tabIndex={family.id === tabId ? 0 : -1} onClick={() => onChange(family.id)} disabled={disabled}>{family.name}</button>)}</div>;
}

// Whether the system asks for a dark page, kept current while the screen follows it.
function useSystemDark(following) {
  const [dark, setDark] = useState(prefersDark);
  useEffect(() => {
    const query = following && typeof window !== 'undefined' ? window.matchMedia?.(DARK_SCHEME) : null;
    if (!query) return undefined;
    const onChange = () => setDark(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [following]);
  return dark;
}

function useNarrowWindow() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 999px)').matches));
  useEffect(() => {
    const query = typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 999px)') : null;
    if (!query) return undefined;
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

export default function DynastyStartCard({ onStart, errorMessage = '', library = EMPTY_LIBRARY, onOpenTab = ignore }) {
  const [error,setError] = useState('');
  const [bookmarks,setBookmarks] = useState([]);
  const [scenarioId,setScenarioId] = useState('');
  const [polityId,setPolityId] = useState('');
  const [familyId,setFamilyId] = useState('');
  const selected = bookmarks.find(b => b.scenarioId === scenarioId);
  const polity = selected?.polities.find(p => p.id === polityId);
  useEffect(() => {
    let alive = true;
    loadHistoricalStartOptions().then(options => {
      if (!alive) return;
      setBookmarks(options);
      const first = options[0];
      if (first) { setScenarioId(first.scenarioId); setPolityId(first.polities[0].id); setFamilyId(first.polities[0].families[0].id); }
    }).catch(failure => { if (alive) setError(playerText(failure?.message, OPTIONS_FAILED)); });
    return () => { alive = false; };
  },[]);
  const chooseStart = useCallback(choice => {
    const chosen = bookmarks.find(b => b.scenarioId === choice.scenarioId)?.polities.find(p => p.id === choice.polityId);
    if (!chosen) return;
    setScenarioId(choice.scenarioId); setPolityId(chosen.id); setFamilyId(chosen.families[0].id);
  }, [bookmarks]);
  const [mode,setMode] = useState('realm');
  const [seed,setSeed] = useState('');
  const [difficulty,setDifficulty] = useState('normal');
  const [busy,setBusy] = useState(false);
  const [connected,setConnected] = useState(isFallbackListConfigured);
  const [tab,setTab] = useState('new');
  const [query,setQuery] = useState('');
  const [hoverKey,setHoverKey] = useState(null);
  const [gameSort,setGameSort] = useState('last');
  const [gameId,setGameId] = useState('');
  const updates = useTranslatorUpdates();
  const narrow = useNarrowWindow();
  const panelRef = useRef(null);
  const [theme,setTheme] = useState(() => {
    try { return localStorage.getItem('oh-dynasty-start-theme') || 'system'; } catch { return 'system'; }
  });
  const systemDark = useSystemDark(theme === 'system');
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  const toggleTheme = () => {
    const next = dark ? 'light' : 'dark'; setTheme(next);
    try { localStorage.setItem('oh-dynasty-start-theme',next); } catch { /* optional persistence */ }
  };
  // The other language is one press away on the first screen: the Options picker is reached from inside a campaign.
  // Each button names its language in the language itself, so the page translator leaves it as written.
  const [switching,setSwitching] = useState(false);
  const current = getStoredLanguage();
  const language = current === 'sv' ? 'sv' : 'en';
  const switchTo = async code => {
    if (switching || code === current) return;
    setSwitching(true);
    logSettingChange('UI language', languageDisplayName(code));
    // Stores the choice and starts the page again in it, as the Options picker does.
    await enterLanguage(code);
  };
  const start = async () => {
    setBusy(true); setError('');
    try { const options = {option:selected,mode,seed,difficulty,scenarioId,date:selected?.date,polityId,...(mode === 'family' ? {familyId} : {})}; await (onStart ? onStart(options) : startDynastyCampaign(options)); }
    catch (failure) { setError(playerText(failure?.message, START_FAILED)); setBusy(false); }
  };
  // The library bar hands over the same failure as written; it gets the same check, once per message.
  const outerError = useMemo(() => errorMessage ? playerText(errorMessage, START_FAILED) : '', [errorMessage]);

  // The realms as the list shows them, and the ones in play: the search hits, or the chosen start's realms.
  // The list and the map follow the search a beat behind the field, so typing stays quick.
  const rows = useMemo(() => historicalStartRows(bookmarks, text => readNative(text, updates)), [bookmarks, updates]);
  const shownQuery = useDeferredValue(query);
  const searching = shownQuery.trim() !== '';
  const groups = useMemo(() => groupStartRowsByStart(rows, shownQuery), [rows, shownQuery]);
  const allGroups = useMemo(() => groupStartRowsByStart(rows, ''), [rows]);
  const hits = useMemo(() => new Set(groups.flatMap(group => group.regions.flatMap(region => region.rows.map(row => row.key)))), [groups]);
  const chosenKey = `${scenarioId}/${polityId}`;
  const starts = useMemo(() => allGroups.map(group => {
    const option = bookmarks.find(b => b.scenarioId === group.scenarioId);
    const count = option?.polities.length ?? 0;
    return { scenarioId: group.scenarioId, date: group.date, label: group.labelSv, eraId: group.eraId, name: option?.name ?? group.labelSv, count,
      countLabel: count === 1 ? 'Ett rike' : `${count} riken` };
  }), [allGroups, bookmarks]);
  // A stop on the strip chooses the start's first realm the search shows; with none shown, the search is cleared.
  const chooseStartOnStrip = useCallback(id => {
    if (busy) return;
    const hit = searching ? groups.find(group => group.scenarioId === id)?.regions[0]?.rows[0] : null;
    const first = hit ?? allGroups.find(group => group.scenarioId === id)?.regions[0]?.rows[0];
    if (!first) return;
    if (first.scenarioId !== scenarioId) chooseStart(first);
    if (!hit) setQuery('');
    if (typeof document !== 'undefined') document.getElementById(startGroupId(id))?.scrollIntoView?.({ block: 'start', behavior: scrollBehavior() });
  }, [busy, searching, groups, allGroups, scenarioId, chooseStart]);

  // Fortsätt: the library's games, the one shown and the pins they stand on.
  const games = library.games ?? NO_GAMES;
  const allGames = [...games.lastPlayed, ...games.archived];
  const game = allGames.find(entry => entry.id === gameId) ?? (gameSort === 'most' ? games.mostPlayed[0] : games.lastPlayed[0]) ?? games.archived[0] ?? null;
  const shownGames = useMemo(() => (tab === 'continue' ? [...(gameSort === 'most' ? games.mostPlayed : games.lastPlayed), ...games.archived] : []), [tab, gameSort, games]);
  const gamePins = useMemo(() => shownGames.flatMap(entry => {
    const pin = seatPinFor(entry.country);
    return pin ? [{ key: entry.id, pin, label: entry.name, sub: '', active: !entry.archived, hidden: false }] : [];
  }), [shownGames]);
  const realmPins = useMemo(() => rows.flatMap(row => {
    const pin = seatPinFor(row.polityId);
    const active = searching ? hits.has(row.key) : row.scenarioId === scenarioId;
    return pin ? [{ key: row.key, pin, label: row.polityName, sub: row.eraLabelSv, active, hidden: searching && !active }] : [];
  }), [rows, searching, hits, scenarioId]);
  const pins = tab === 'continue' ? gamePins : realmPins;
  const choosePin = useCallback(key => {
    if (busy) return;
    if (tab === 'continue') { setGameId(key); return; }
    const row = rows.find(entry => entry.key === key);
    if (row && row.key !== chosenKey) chooseStart(row);
  }, [busy, tab, rows, chosenKey, chooseStart]);
  const showPanel = () => panelRef.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: 'start' });
  // Fortsätt and Ny kampanj are tabs over the rail: the arrows move between them, as in a tab list.
  const onTabsKeyDown = event => {
    if (!NAV_KEYS.includes(event.key)) return;
    event.preventDefault();
    const next = TABS[steppedIndex(event.key, TABS.findIndex(([id]) => id === tab), TABS.length)][0];
    setTab(next);
    if (typeof document !== 'undefined') document.getElementById(`atlas-tab-${next}`)?.focus();
  };
  // On a narrow window the panel follows the list; a bar at the foot leads to it until it is in view.
  const [panelSeen,setPanelSeen] = useState(false);
  useEffect(() => {
    const node = panelRef.current;
    if (!narrow || typeof IntersectionObserver === 'undefined' || !(node instanceof Element)) return undefined;
    const observer = new IntersectionObserver(([entry]) => setPanelSeen(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [narrow]);

  const why = !connected ? 'Anslut Claude Code eller Codex för att starta.' : !selected ? 'Välj ett rike i listan.' : '';
  const shownError = error || outerError;
  const startLabel = busy ? 'Kampanjen skapas…' : mode === 'realm' ? 'Starta som riket' : 'Starta som familjen';
  const families = polity?.families ?? [];
  const ruler = polity?.ruler;
  // The detail heading: the realm's name, its parenthesis on a line of its own, its region and its seat.
  const [realmName, realmAside] = splitRealmName(polity ? readNative(polity.name, updates) : '');
  const regionLabel = allGroups.find(group => group.scenarioId === scenarioId)?.regions.find(region => region.rows.some(row => row.key === chosenKey))?.labelSv ?? '';
  const seat = polity ? seatPinFor(polity.id) : null;
  const visibleCount = games.lastPlayed.length;

  // data-native-text: the screen is written in Swedish, so the page translator applies its whole native book here.
  return <section className="atlas" data-theme={theme} aria-label="Attainder: historiska dynastier, 3300 f.Kr.–1530 e.Kr." data-native-text>
    <div className="atlas-brand"><AtlasIcon name="brand" /><h1 className="atlas-display">Attainder</h1></div>
    <AtlasMap pins={pins} selectedKey={tab === 'continue' ? game?.id : chosenKey} hoverKey={hoverKey} onChoose={choosePin} onHover={setHoverKey} language={language} disabled={busy} />
    <header className="atlas-topbar">
      <button type="button" className="atlas-gbtn has-text" onClick={() => onOpenTab('scenarios')} aria-label="Scenarier"><AtlasIcon name="scroll" /><span className="atlas-gbtn-label">Scenarier</span></button>
      <button type="button" className="atlas-gbtn has-text" onClick={() => onOpenTab('community')} aria-label="Community"><AtlasIcon name="people" /><span className="atlas-gbtn-label">Community</span></button>
      <span className="atlas-sep" aria-hidden="true" />
      <div className="atlas-lang" role="group" aria-label="Språk">
        {SWITCH_LANGUAGES.map(code => LANGUAGES.find(entry => entry.code === code)).filter(Boolean).map(entry =>
          <button key={entry.code} type="button" lang={entry.code} aria-pressed={entry.code === current} data-short={entry.code.toUpperCase()}
            onClick={() => switchTo(entry.code)} disabled={switching} data-no-translate>{entry.native}</button>)}
      </div>
      <button type="button" className="atlas-gbtn is-icon" onClick={toggleTheme} aria-label="Växla mellan ljust och mörkt tema"><AtlasIcon name={dark ? 'sun' : 'moon'} /></button>
    </header>

    <aside className="atlas-rail" aria-label="Riken och sparade spel">
      <div className="atlas-rail-top">
        <div className="atlas-tabs" role="tablist" aria-label="Start" data-index={tab === 'new' ? 0 : 1} onKeyDown={onTabsKeyDown}>
          <span className="atlas-tabs-pill" aria-hidden="true" />
          {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`atlas-tab-${id}`} aria-selected={tab === id} aria-controls="atlas-rail-panel"
            tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{label}{id === 'continue' && visibleCount > 0 && <span className="atlas-badge atlas-num">{visibleCount}</span>}</button>)}
        </div>
      </div>
      <div className="atlas-rail-panel" id="atlas-rail-panel" role="tabpanel" aria-labelledby={`atlas-tab-${tab}`}>
        {tab === 'new'
          ? <HistoricalStartPicker options={bookmarks} rows={rows} groups={groups} value={{scenarioId,polityId}} onChange={chooseStart} disabled={busy} query={query} onQueryChange={setQuery}
            updates={updates} hoverKey={hoverKey} onHover={setHoverKey} />
          : <SavedGamesRail games={games} loaded={library.loaded !== false} sort={gameSort} onSort={setGameSort} selectedId={game?.id} activeGameId={library.activeGameId}
            onSelect={setGameId} onNew={() => setTab('new')} onImport={library.onImport ?? ignore} onRefresh={library.onRefresh ?? ignore} language={language} />}
      </div>
    </aside>

    {tab === 'new'
      ? <AtlasTimeline starts={starts} value={scenarioId} onChoose={chooseStartOnStrip} disabled={busy} />
      : <SavedGamesStrip latest={games.lastPlayed[0]} onPlay={library.onActivate ?? ignore} onNew={() => setTab('new')} language={language} />}

    <aside className="atlas-panel" ref={panelRef} aria-label={tab === 'new' ? 'Kampanjen' : 'Det valda spelet'}>
      {tab === 'new' ? <>
        <div className="atlas-panel-body">
          {polity ? <div className="atlas-detail" key={chosenKey}>
            <h2 className="atlas-realm" data-no-translate>{realmName}{realmAside && <span className="atlas-realm-aside">{realmAside}</span>}</h2>
            <div className="atlas-meta"><EraChip text={selected.label ?? ''} updates={updates} />{regionLabel && <span>{regionLabel}</span>}
              {seat && <span className="atlas-seat"><span>Säte</span> <b data-no-translate>{seatName(seat, language)}</b></span>}</div>
            {ruler?.name && <div className="atlas-ruler"><AtlasIcon name="person" /><span className="atlas-ruler-text"><strong>{ruler.name}</strong>{ruler.originLabelSv && <small>{ruler.originLabelSv}</small>}</span></div>}
            <p className="atlas-context">{polity.context ?? selected.context ?? "Inget giltigt historiskt scenario är tillgängligt."}</p>
          </div> : <p className="atlas-context">{selected?.context ?? "Inget giltigt historiskt scenario är tillgängligt."}</p>}
          <div className="atlas-form">
            <section className="atlas-sec" aria-labelledby="atlas-follow">
              <h3 id="atlas-follow">Följ</h3>
              <Segmented label="Kampanjens identitet" items={MODES} value={mode} onChange={setMode} disabled={busy} dataKey="data-mode" />
              {mode === 'realm'
                ? polity && <div className="atlas-chips"><span className="atlas-chip is-static">{polity.name}</span></div>
                : <FamilyChips families={families} value={familyId} onChange={setFamilyId} disabled={busy} />}
              <p className="atlas-help" aria-live="polite">{MODES.find(([id]) => id === mode)[2]}</p>
            </section>
            <section className="atlas-sec" aria-labelledby="atlas-difficulty">
              <h3 id="atlas-difficulty">Svårighetsgrad</h3>
              <Segmented label="Svårighetsgrad" items={DYNASTY_DIFFICULTIES} value={difficulty} onChange={setDifficulty} disabled={busy} dataKey="data-difficulty" />
              <p className="atlas-help">Lätt ger dina omstridda handlingar 10 procentenheter högre chans och andras handlingar mot dig 10 lägre. Svår gör tvärtom. Valet sparas i kampanjen.</p>
            </section>
            <section className="atlas-sec" aria-labelledby="atlas-narrator">
              <h3 id="atlas-narrator">Berättare</h3>
              <LocalModelConnect layout="atlas" onConnected={()=>setConnected(true)} />
            </section>
            <div>
              {selected && <details className="atlas-disclosure"><summary><span>Källor och osäkerhet</span><AtlasIcon name="chevron" /></summary><div className="atlas-disclosure-body">
                <p>{selected.coverage}</p><p>{coverageLineSv(selected)}</p>{polity?.mechanicsNote && <p>{polity.mechanicsNote}</p>}<p>{selected.calendarNote}</p><p>Utvecklingen efter starten kan avvika från verklig historia.</p></div></details>}
              <details className="atlas-disclosure"><summary><span>Kampanjfrö (valfritt)</span><AtlasIcon name="chevron" /></summary><div className="atlas-disclosure-body">
                <label className="atlas-field" htmlFor="dynasty-seed">Frö för kampanjens start<input id="dynasty-seed" type="number" min="1" max="4294967295" step="1" value={seed} onChange={event=>setSeed(event.target.value)} placeholder="104729" disabled={busy} /></label>
                <p>Återskapa samma start med ett valt frö. Modellens berättelse kan variera.</p></div></details>
            </div>
          </div>
        </div>
        <footer className="atlas-foot">
          {shownError ? <p className="atlas-why is-error" role="alert">{shownError}</p> : <p className="atlas-why" role="status">{why}</p>}
          <button className={busy ? 'atlas-go is-busy' : 'atlas-go'} type="button" onClick={start} disabled={busy || !connected || !selected} aria-busy={busy}>
            <span className="atlas-label-swap" key={startLabel}>{startLabel}</span><AtlasIcon name="arrow" /><span className="atlas-go-bar" aria-hidden="true" /></button>
        </footer>
      </> : game ? <>
        <div className="atlas-panel-body">{error && <p className="atlas-alert" role="alert">{error}</p>}<SavedGameDetail game={game} active={game.id === library.activeGameId} language={language} /></div>
        <SavedGameFooter key={game.id} game={game} active={game.id === library.activeGameId} busy={Boolean(library.busy)} onPlay={library.onActivate ?? ignore} onArchive={library.onArchive ?? ignore}
          onEdit={library.onEdit ?? ignore} onClone={library.onClone ?? ignore} onExport={library.onExport ?? ignore} />
      </> : <div className="atlas-panel-body">{error && <p className="atlas-alert" role="alert">{error}</p>}<div className="atlas-none"><p>Här visas det spel du väljer i listan.</p>
        <button type="button" className="atlas-button" onClick={() => setTab('new')}><AtlasIcon name="arrow" /><span>Ny kampanj</span></button></div></div>}
    </aside>
    {narrow && tab === 'new' && polity && <button type="button" className={panelSeen ? 'atlas-peek is-away' : 'atlas-peek'} onClick={showPanel} tabIndex={panelSeen ? -1 : 0}><span>{polity.name}</span><AtlasIcon name="chevron" /></button>}
  </section>;
}
