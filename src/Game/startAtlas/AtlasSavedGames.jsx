import { useEffect, useRef, useState } from 'react';
import { useBackToClose } from '../../runtime/backToClose.js';
import AtlasIcon from './AtlasIcon.jsx';
import { formatGameDate, formatPlayedAt } from './savedGameDates.js';

// The Atlas start screen's Fortsätt tab: the player's own games from the library, in the rail, the
// panel and the time strip. The library bar owns the games and every action on them; these parts
// only show them and hand the clicks back.
const roundOf = game => game.round || 1;
const eventsLine = (count = 0) => (count === 1 ? 'En händelse' : `${count} händelser`);

function GameRow({ game, chosen, active, tabStop, onSelect, language }) {
  const events = game.eventCount ?? 0, round = roundOf(game);
  return <button type="button" role="radio" aria-checked={chosen} tabIndex={tabStop ? 0 : -1} data-game-id={game.id} className="atlas-row" onClick={() => onSelect(game.id)}>
    <span className="atlas-row-mark" aria-hidden="true" />
    <span className="atlas-row-text">
      <span className="atlas-row-name">{game.name}{active && <span className="atlas-tag">Aktuellt</span>}</span>
      <span className="atlas-row-sub"><span data-no-translate>{formatGameDate(game.currentDate, language)}</span>{` · Runda ${round}`}</span>
      <span className={events ? 'atlas-row-origin is-due' : 'atlas-row-origin'}>{eventsLine(events)}</span>
    </span>
  </button>;
}

const NAV_KEYS = ['ArrowUp', 'ArrowDown', 'Home', 'End'];
const MENU_KEYS = NAV_KEYS;
const SORTS = [['last', 'Senast spelade'], ['most', 'Mest spelade']];

/**
 * The rail: Senast spelade or Mest spelade, then the archived games. `games` is the library bar's
 * { lastPlayed, mostPlayed, archived }; `loaded` is false until the library has answered.
 */
export function SavedGamesRail({ games, loaded, sort, onSort, selectedId, activeGameId, onSelect, onNew, onImport, onRefresh, language }) {
  const shelf = sort === 'most' ? games.mostPlayed : games.lastPlayed;
  const all = [...shelf, ...games.archived];
  const tabId = all.some(game => game.id === selectedId) ? selectedId : all[0]?.id;
  const onKeyDown = event => {
    if (!NAV_KEYS.includes(event.key) || all.length === 0) return;
    event.preventDefault();
    const at = all.findIndex(game => game.id === selectedId);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1
      : (Math.max(at, 0) + (event.key === 'ArrowUp' ? all.length - 1 : 1)) % all.length;
    onSelect(all[index].id);
    event.currentTarget.querySelector(`[data-game-id="${all[index].id.replace(/["\\]/g, '\\$&')}"]`)?.focus();
  };
  const row = game => <GameRow key={game.id} game={game} chosen={game.id === selectedId} active={game.id === activeGameId} tabStop={game.id === tabId} onSelect={onSelect} language={language} />;
  const sortIndex = Math.max(0, SORTS.findIndex(([id]) => id === sort));
  const archivedCount = games.archived.length;
  return <div className="historical-start-picker atlas-saved">
    {!loaded && <p className="atlas-count">Läser in dina spel…</p>}
    {loaded && all.length === 0 && <div className="atlas-none" role="status">
      <p>Du har inga sparade spel än. Starta en ny kampanj, eller importera ett spel som någon har exporterat.</p>
      <button type="button" className="atlas-button" onClick={onNew}><AtlasIcon name="arrow" /><span>Ny kampanj</span></button>
    </div>}
    {loaded && all.length > 0 && <>
      {shelf.length > 0 && <div className="atlas-seg is-compact atlas-sort" role="radiogroup" aria-label="Sortering" style={{ '--n': SORTS.length, '--i': sortIndex }}>
        <span className="atlas-seg-pill" aria-hidden="true" />
        {SORTS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={sort === id} tabIndex={sort === id ? 0 : -1} onClick={() => onSort(id)}>{label}</button>)}
      </div>}
      <p className="atlas-count atlas-num">{eventsLine(shelf.reduce((sum, game) => sum + (game.eventCount ?? 0), 0))}</p>
      {/* The shelf and the archive are two radio groups with one tab stop between them: the list holds one choice. */}
      <div className="atlas-list" onKeyDown={onKeyDown}>
        {shelf.length > 0 && <div role="radiogroup" aria-label="Sparade spel">{shelf.map(row)}</div>}
        {archivedCount > 0 && <>
          <h2 className="atlas-group-region" id="atlas-archived-heading">{`Arkiverade (${archivedCount})`}</h2>
          <div role="radiogroup" aria-labelledby="atlas-archived-heading">{games.archived.map(row)}</div>
        </>}
      </div>
    </>}
    <div className="atlas-rail-foot">
      <button type="button" className="atlas-button is-small" onClick={onImport}><AtlasIcon name="import" /><span>Importera spel</span></button>
      <button type="button" className="atlas-button is-small" onClick={onRefresh}><AtlasIcon name="refresh" /><span>Uppdatera</span></button>
    </div>
  </div>;
}

/** The panel's account of one saved game. */
export function SavedGameDetail({ game, active, language }) {
  const played = formatPlayedAt(game.lastPlayedAt, language);
  return <div className="atlas-detail" key={game.id}>
    <h2 className="atlas-realm">{game.name}</h2>
    <div className="atlas-meta">
      {game.scenarioName && <span className="atlas-era-chip">{game.scenarioName}</span>}
      {active && <span>Aktuellt spel</span>}
      {game.archived && <span>Arkiverat</span>}
    </div>
    {game.description && <p className="atlas-context">{game.description}</p>}
    <dl className="atlas-kv">
      <div><dt>Datum i spelet</dt><dd className="atlas-num" data-no-translate>{formatGameDate(game.currentDate, language) || '–'}</dd></div>
      <div><dt>Runda</dt><dd className="atlas-num">{roundOf(game)}</dd></div>
      {played && <div><dt>Senast spelat</dt><dd className="atlas-num" data-no-translate>{played}</dd></div>}
      <div><dt>Väntande handlingar</dt><dd className={game.pendingActions ? 'atlas-num is-due' : 'atlas-num'}>{game.pendingActions ?? 0}</dd></div>
      <div><dt>Händelser</dt><dd className="atlas-num">{game.eventCount ?? 0}</dd></div>
    </dl>
    {game.scenarioMissing && <p className="atlas-help">Kartan till det här spelet finns inte i ditt bibliotek. Spela öppnar en fråga om var den kan hämtas.</p>}
  </div>;
}

/** The panel's footer: Spela, Arkivera and the ⋮ menu with Redigera, Klona and Exportera. */
export function SavedGameFooter({ game, active, busy, onPlay, onArchive, onEdit, onClone, onExport }) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
  // A press outside the menu or Escape closes it, unless an export is under way.
  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const onPointerDown = event => {
      if (exporting || menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const onKey = event => { if (event.key === 'Escape' && !exporting) { setOpen(false); buttonRef.current?.focus(); } };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointerDown, true); document.removeEventListener('keydown', onKey); };
  }, [open, exporting]);
  // On a touch device the system Back closes the open menu first, as it closed the game card's menu.
  useBackToClose(open, () => setOpen(false));
  // The menu opens with its first item focused; the arrows, Home and End move through it and Tab leaves it closed.
  useEffect(() => {
    if (open) menuRef.current?.querySelector?.('[role="menuitem"]:not(:disabled)')?.focus();
  }, [open]);
  const onMenuKeyDown = event => {
    if (event.key === 'Tab') { if (!exporting) setOpen(false); return; }
    if (!MENU_KEYS.includes(event.key)) return;
    event.preventDefault();
    const items = [...(event.currentTarget.querySelectorAll?.('[role="menuitem"]:not(:disabled)') ?? [])];
    if (items.length === 0) return;
    const at = items.indexOf(event.target);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (Math.max(at, 0) + (event.key === 'ArrowUp' ? items.length - 1 : 1)) % items.length;
    items[index].focus();
  };
  const runExport = async () => {
    setExporting(true);
    try { await onExport(game); } finally { setExporting(false); setOpen(false); }
  };
  return <footer className="atlas-foot">
    <div className="atlas-acts">
      <button type="button" className="atlas-go" onClick={() => onPlay(game.id)}><AtlasIcon name="play" /><span>{active ? 'Återgå till spelet' : 'Spela'}</span></button>
      <button type="button" className="atlas-sec2" onClick={() => onArchive(game)} title={game.archived ? 'Flytta tillbaka till biblioteket' : 'Dölj spelet utan att radera det'}>
        <AtlasIcon name="archive" /><span>{game.archived ? 'Avarkivera' : 'Arkivera'}</span></button>
      <button type="button" className="atlas-sec2 is-square" ref={buttonRef} aria-haspopup="menu" aria-expanded={open} aria-label={busy ? 'Arbetar…' : 'Fler val för spelet'}
        disabled={busy} onClick={() => setOpen(value => !value)}><AtlasIcon name="more" /></button>
      {open && <div className="atlas-menu" ref={menuRef}><div className="atlas-menu-items" role="menu" aria-label="Fler val för spelet" onKeyDown={onMenuKeyDown}>
        <button type="button" role="menuitem" tabIndex={-1} disabled={exporting} onClick={() => { setOpen(false); onEdit(game.id); }}><AtlasIcon name="edit" /><span>Redigera</span></button>
        <button type="button" role="menuitem" tabIndex={-1} disabled={exporting} onClick={() => { setOpen(false); onClone(game); }}><AtlasIcon name="clone" /><span>Klona</span></button>
        <button type="button" role="menuitem" tabIndex={-1} disabled={exporting} onClick={runExport}><AtlasIcon name="export" /><span>{exporting ? 'Exporterar…' : 'Exportera'}</span></button></div>
        <p>Ett exporterat spel innehåller kampanjens samtal, rådgivare och händelser. Läs igenom det innan du delar det offentligt.</p>
      </div>}
    </div>
  </footer>;
}

/** The time strip in the Fortsätt tab: the latest game and one press to go on with it. */
export function SavedGamesStrip({ latest, onPlay, onNew, language }) {
  return <section className="atlas-timeline" aria-label="Senaste spelet">
    <div className="atlas-tl-continue">
      {latest
        ? <><p>Senast spelade: <strong>{latest.name}</strong>{formatPlayedAt(latest.lastPlayedAt, language) && <span className="atlas-num" data-no-translate>{` · ${formatPlayedAt(latest.lastPlayedAt, language)}`}</span>}</p>
          <button type="button" className="atlas-button" onClick={() => onPlay(latest.id)}><AtlasIcon name="play" /><span>Fortsätt senaste</span></button></>
        : <><p>Inga sparade spel ännu.</p><button type="button" className="atlas-button" onClick={onNew}><AtlasIcon name="arrow" /><span>Ny kampanj</span></button></>}
    </div>
  </section>;
}
