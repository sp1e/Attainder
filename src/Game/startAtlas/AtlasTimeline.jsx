import { memo, useEffect, useRef, useState } from 'react';
import { HISTORICAL_ERAS } from '../../../server/historicalStartSummary.js';

// The time strip under the Atlas map: the eras as bars and one stop per historical start. The axis
// gives the long span before year 0 less room than the 1 560 years after it, as the draft does, so the
// medieval starts do not crowd together.
const FIRST_YEAR = -3100, LAST_YEAR = 1560, BCE_SHARE = 0.24;
export const axisPosition = year => (year <= 0
  ? BCE_SHARE * (year - FIRST_YEAR) / -FIRST_YEAR
  : BCE_SHARE + (1 - BCE_SHARE) * year / LAST_YEAR);
const percent = share => `${(share * 100).toFixed(3)}%`;
const TICKS = [-3000, -2500, -2000, -1500, -1000, -500, 500, 1000, 1500];
const TIGHT_WIDTH = 540;
// The era names sit on up to three rows; a name moves down when it would touch the one before it.
// Widths are estimated from the length, since the strip measures only itself.
const LABEL_CHAR_PX = 7, LABEL_GAP_PX = 10;
const NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

function eraRows(width) {
  const ends = [-Infinity, -Infinity, -Infinity];
  return HISTORICAL_ERAS.map(era => {
    const from = axisPosition(Math.max(era.fromYear, FIRST_YEAR)), to = axisPosition(Math.min(era.toYear, LAST_YEAR));
    const centre = width * (from + to) / 2, half = (era.labelSv.length * LABEL_CHAR_PX) / 2;
    let row = 0;
    while (row < 2 && centre - half < ends[row] + LABEL_GAP_PX) row += 1;
    ends[row] = centre + half;
    return { era, from, to, row };
  });
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (typeof ResizeObserver === 'undefined' || !node?.getBoundingClientRect) return undefined;
    const measure = () => setWidth(node.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

const yearOf = date => Number.parseInt(String(date), 10);
const stopSelector = id => `[data-stop="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : String(id).replace(/["\\]/g, '\\$&')}"]`;

/** starts: [{ scenarioId, date, label, eraId, name, countLabel }] in date order; value is the chosen scenarioId. */
function AtlasTimeline({ starts, value, onChoose, disabled = false }) {
  const axisRef = useRef(null);
  const width = useWidth(axisRef);
  const chosen = starts.find(start => start.scenarioId === value);
  const startYears = new Set(starts.map(start => yearOf(start.date)));
  const onKeyDown = event => {
    if (disabled || !NAV_KEYS.includes(event.key) || starts.length === 0) return;
    event.preventDefault();
    const at = starts.findIndex(start => start.scenarioId === value);
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? starts.length - 1 : (Math.max(at, 0) + (back ? starts.length - 1 : 1)) % starts.length;
    onChoose(starts[index].scenarioId);
    event.currentTarget.querySelector(stopSelector(starts[index].scenarioId))?.focus();
  };
  return <section className="atlas-timeline" aria-label="Tidslinje över starterna">
    <div className="atlas-tl-head">
      <span className="atlas-tl-name">{chosen?.name ?? ''}</span>
      {chosen && <span className="atlas-tl-count atlas-num">{chosen.countLabel}</span>}
    </div>
    <div className={width > 0 && width < TIGHT_WIDTH ? 'atlas-tl-axis is-tight' : 'atlas-tl-axis'} ref={axisRef}>
      {/* The eras, the ticks and the year 0 are drawing; the stops above them are the choice. */}
      <div className="atlas-tl-layer" aria-hidden="true">
        <div className="atlas-tl-line" />
        {eraRows(width).map(({ era, from, to, row }) => <div key={era.id} className={`atlas-era${era.id === chosen?.eraId ? ' is-on' : ''}${row ? ` is-row${row}` : ''}`}
          style={{ left: percent(from), width: percent(to - from) }}><i /><span>{era.labelSv}</span></div>)}
        {TICKS.filter(year => !startYears.has(year)).map(year => <i key={year} className="atlas-tl-tick" style={{ left: percent(axisPosition(year)) }} />)}
        <span className="atlas-tl-zero atlas-num" style={{ left: percent(axisPosition(0)) }}>0</span>
      </div>
      <div className="atlas-tl-layer is-stops" role="radiogroup" aria-label="Historiska starter från 3300 f.Kr. till 1530 e.Kr." onKeyDown={onKeyDown}>
        {starts.map((start, index) => {
          const year = yearOf(start.date), abs = String(Math.abs(year));
          const short = year < 0 ? `${abs} f.Kr.` : abs;
          const on = start.scenarioId === value;
          return <button key={start.scenarioId} type="button" role="radio" data-stop={start.scenarioId} aria-checked={on} tabIndex={on || (!chosen && index === 0) ? 0 : -1}
            className="atlas-stop" style={{ left: percent(axisPosition(year)) }} aria-label={`${start.label}, ${start.name}`} disabled={disabled} onClick={() => onChoose(start.scenarioId)}>
            <span className="atlas-stop-label atlas-num"><span className="is-full">{start.label}</span><span className="is-short">{short}</span></span>
            <span className="atlas-stop-mark" />
          </button>;
        })}
      </div>
    </div>
  </section>;
}

export default memo(AtlasTimeline);
