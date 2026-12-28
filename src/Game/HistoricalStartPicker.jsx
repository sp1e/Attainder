import { useEffect, useRef } from 'react';
import { groupStartRowsByStart, historicalStartRows } from '../runtime/historicalStartPicker.js';
import { readNative } from '../runtime/useTranslatorUpdates.js';
import AtlasIcon from './startAtlas/AtlasIcon.jsx';

// The Atlas rail's list of historical starts: a search field over rows grouped by start, then region.
// Each region under a start is a radio group named by its two headings; the groups share one roving tab stop
// and the arrows walk across them, since the list holds one choice. The card owns the search text (the map
// frames the hits), the translator count (one listener for the whole page) and, when it has them, the rows.
const NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
const keyOf = value => (value ? `${value.scenarioId}/${value.polityId}` : '');
const rowSelector = key => `[data-start-key="${key.replace(/["\\]/g, '\\$&')}"]`;
export const startGroupId = scenarioId => `atlas-start-${scenarioId}`;
const NARROW = '(max-width: 999px)';

// Arrows step through the shown rows and wrap; Home and End jump to the ends. A chosen start the
// search hides counts as standing before the first row.
const steppedIndex = (count, at, key) => {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const back = key === 'ArrowUp' || key === 'ArrowLeft';
  if (at < 0) return back ? count - 1 : 0;
  return (at + (back ? count - 1 : 1)) % count;
};

// Each line is one text node in the source language, so the page translator can swap it whole.
function StartRow({ row, chosen, tabStop, hovered, disabled, onChoose, onHover }) {
  const name = row.kindLabelSv ? `${row.polityName} · ${row.kindLabelSv}` : row.polityName;
  const sub = row.rulerName ? `${row.eraLabelSv} · ${row.rulerName}` : row.eraLabelSv;
  return <button type="button" role="radio" data-start-key={row.key} tabIndex={tabStop ? 0 : -1} aria-checked={chosen}
    className={hovered ? 'atlas-row is-hover' : 'atlas-row'} onClick={() => onChoose(row)} disabled={disabled}
    onPointerEnter={() => onHover(row.key)} onPointerLeave={() => onHover(null)} onFocus={() => onHover(row.key)} onBlur={() => onHover(null)}>
    <span className="atlas-row-mark" aria-hidden="true" />
    <span className="atlas-row-text">
      <span className="atlas-row-name">{name}</span>
      <span className="atlas-row-sub">{sub}</span>
      {row.rulerOrigin && <span className="atlas-row-origin">{row.rulerOrigin}</span>}
    </span>
  </button>;
}

const noHover = () => {};

export default function HistoricalStartPicker({ options, rows: givenRows, groups: givenGroups, value, onChange, disabled = false, query = '', onQueryChange,
  updates = 0, hoverKey = null, onHover = noHover }) {
  // The native book: in English mode the rows read English on the page, and the search must match that too.
  const rows = givenRows ?? historicalStartRows(options, (text) => readNative(text, updates));
  const groups = givenGroups ?? groupStartRowsByStart(rows, query);
  const shown = groups.flatMap(start => start.regions.flatMap(region => region.rows));
  const chosenKey = keyOf(value);
  const chosenShown = shown.some(row => row.key === chosenKey);
  const tabKey = chosenShown ? chosenKey : shown[0]?.key;
  // A choice the search hides still goes to Start, so the rail names it under the list.
  const hiddenChoice = chosenShown ? null : rows.find(row => row.key === chosenKey);
  // Choosing the chosen row again is no change; the card would otherwise reset the picked family.
  const choose = row => { if (row.key !== chosenKey) onChange({ scenarioId: row.scenarioId, polityId: row.polityId }); };
  const onKeyDown = event => {
    if (disabled || !NAV_KEYS.includes(event.key) || shown.length === 0) return;
    event.preventDefault();
    const next = shown[steppedIndex(shown.length, shown.findIndex(row => row.key === chosenKey), event.key)];
    choose(next); event.currentTarget.querySelector(rowSelector(next.key))?.focus();
  };
  // On a desktop the chosen row is scrolled into the rail once, at once, when the list first shows it. A narrow
  // window scrolls the whole page, which would carry the player past the map.
  const listRef = useRef(null);
  const placedRef = useRef(false);
  useEffect(() => {
    if (placedRef.current || !chosenShown || typeof window === 'undefined') return;
    const node = listRef.current?.querySelector?.(rowSelector(chosenKey));
    if (!node) return;
    placedRef.current = true;
    if (!window.matchMedia?.(NARROW).matches) node.scrollIntoView?.({ block: 'center', behavior: 'instant' });
  }, [chosenKey, chosenShown]);
  const searching = query.trim() !== '';
  const count = shown.length === 1 ? 'En träff' : `${shown.length} av ${rows.length} riken`;
  return <div className="historical-start-picker" data-native-text>
    <div className="atlas-search">
      <AtlasIcon name="search" />
      <label className="atlas-vh" htmlFor="historical-search">Sök rike, härskare eller tid</label>
      <input id="historical-search" type="search" autoComplete="off" spellCheck={false} value={query} placeholder="Sök rike, härskare eller tid"
        onChange={event => onQueryChange(event.target.value)} disabled={disabled} />
      {searching && <button type="button" className="atlas-search-clear" aria-label="Rensa sökningen" onClick={() => onQueryChange('')}><AtlasIcon name="close" /></button>}
    </div>
    <p className="atlas-count atlas-num" aria-live="polite">{searching ? count : `${rows.length} riken i ${groups.length} starter`}</p>
    {rows.length > 0 && shown.length === 0 && <div className="atlas-none" role="status"><p>Inga starter matchar sökningen.</p>
      <button type="button" className="atlas-button is-small" onClick={() => onQueryChange('')}>Rensa sökningen</button></div>}
    {shown.length > 0 && <div className="atlas-list" ref={listRef} onKeyDown={onKeyDown}>
      {groups.map(start => {
        const startId = startGroupId(start.scenarioId);
        return <section key={start.scenarioId} id={startId} aria-labelledby={`${startId}-heading`}>
          <h2 className="atlas-group-start" id={`${startId}-heading`}><span className="atlas-num">{start.labelSv}</span><span>{start.eraLabelSv}</span></h2>
          {start.regions.map(region => <div key={region.regionId}>
            <h3 className="atlas-group-region" id={`${startId}-${region.regionId}`}>{region.labelSv}</h3>
            <div role="radiogroup" aria-labelledby={`${startId}-heading ${startId}-${region.regionId}`}>
              {region.rows.map(row => <StartRow key={row.key} row={row} chosen={row.key === chosenKey} tabStop={row.key === tabKey}
                hovered={row.key === hoverKey} disabled={disabled} onChoose={choose} onHover={onHover} />)}
            </div>
          </div>)}
        </section>;
      })}
    </div>}
    {hiddenChoice && <p className="atlas-chosen-hidden">{`Vald start: ${hiddenChoice.polityName} · ${hiddenChoice.eraLabelSv}`}</p>}
  </div>;
}
