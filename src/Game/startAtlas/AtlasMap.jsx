import { memo, useEffect, useRef, useState } from 'react';
import { seatCoordinates, seatName } from './seatPins.js';
import {
  LAT_BOTTOM, WORLD_HEIGHT, WORLD_VIEW, WORLD_VIEW_LIMITS, WORLD_WIDTH, dotPath, dotsAround, fitCamera, projectX, projectY, worldDots,
} from './worldDots.js';

// The Atlas start screen's map: the world as a dot matrix, a pin on each realm's seat and a camera
// that frames the pins in play. It is decoration beside the list, which is the keyboard path, so the
// stage is hidden from assistive technology and its pins take no tab stop.
const NARROW = '(max-width: 999px)';
const LABEL_ROOM = 150;

let landPath = null;
const landDots = () => (landPath ??= dotPath(worldDots()));
const glowCache = new Map();
// The two rings of lit dots under a seat, drawn once per seat for the session.
const glowFor = pin => {
  const key = `${pin.lon},${pin.lat}`;
  if (!glowCache.has(key)) {
    const { near, mid } = dotsAround(pin);
    glowCache.set(key, { near: dotPath(near), mid: dotPath(mid) });
  }
  return glowCache.get(key);
};

const MERIDIANS = Array.from({ length: 13 }, (_, index) => -180 + index * 30);
const PARALLELS = [60, 30, 0, -30];

function Graticule() {
  return <g className="atlas-grat">
    {MERIDIANS.map(lon => <line key={`m${lon}`} x1={projectX(lon)} x2={projectX(lon)} y1={0} y2={projectY(LAT_BOTTOM)} />)}
    {PARALLELS.map(lat => <line key={`p${lat}`} className={lat === 0 ? 'is-eq' : undefined} x1={0} x2={WORLD_WIDTH} y1={projectY(lat)} y2={projectY(lat)} />)}
  </g>;
}

// The graticule and the land never change, so they are drawn once and kept out of each pin update.
const LandLayer = memo(function LandLayer() {
  return <><Graticule /><path className="atlas-dots" d={landDots()} /></>;
});

// The stage's size and whether the window is narrow, kept current; zero until measured.
function useStageBox(ref) {
  const [box, setBox] = useState({ width: 0, height: 0, narrow: false });
  useEffect(() => {
    const node = ref.current;
    if (typeof ResizeObserver === 'undefined' || typeof window === 'undefined' || !node?.getBoundingClientRect) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setBox({ width: rect.width, height: rect.height, narrow: window.matchMedia?.(NARROW).matches ?? false });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return box;
}

// Where the pins are framed: under the top bar on a desktop, the whole strip on a narrow window.
const frameOf = ({ width, height, narrow }) => (narrow
  ? { l: 14, t: 14, w: width - 28, h: height - 28 }
  : { l: 30, t: 98, w: width - 60, h: height - 150 });

/**
 * pins: [{ key, pin: {ort, lat, lon}, label, sub, active, hidden }]; selectedKey and hoverKey name one of them;
 * `disabled` turns the pins off while a campaign is being made.
 * Labels are source text, so the page translator reads them; the seat and its coordinates are written per language.
 */
function AtlasMap({ pins, selectedKey, hoverKey, onChoose, onHover, language, disabled = false }) {
  const stageRef = useRef(null);
  const box = useStageBox(stageRef);
  const [placed, setPlaced] = useState(false);
  const frame = frameOf(box);
  const measured = frame.w > 20 && frame.h > 20;
  const focus = pins.filter(entry => entry.active).map(entry => entry.pin);
  const camera = measured
    ? (focus.length ? fitCamera(focus, frame) : fitCamera(WORLD_VIEW, frame, WORLD_VIEW_LIMITS))
    : { k: 0.3, tx: 0, ty: 0 };
  // The first framing is placed at once; later ones glide.
  useEffect(() => {
    if (!measured || placed || typeof window === 'undefined') return undefined;
    const frameId = window.requestAnimationFrame(() => setPlaced(true));
    return () => window.cancelAnimationFrame(frameId);
  }, [measured, placed]);
  const selected = pins.find(entry => entry.key === selectedKey);
  return <div className={placed ? 'atlas-stage' : 'atlas-stage is-snap'} ref={stageRef} aria-hidden="true">
    <div className="atlas-world" style={{ width: WORLD_WIDTH, height: WORLD_HEIGHT, transform: `translate(${camera.tx.toFixed(1)}px, ${camera.ty.toFixed(1)}px) scale(${camera.k.toFixed(4)})` }}>
      <svg viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} focusable="false">
        <LandLayer />
        {pins.map(entry => {
          const glow = glowFor(entry.pin);
          const state = `${entry.active ? ' is-on' : ''}${entry.key === selectedKey ? ' is-sel' : ''}`;
          return <g key={entry.key}><path className={`atlas-lit is-mid${state}`} d={glow.mid} /><path className={`atlas-lit is-near${state}`} d={glow.near} /></g>;
        })}
      </svg>
    </div>
    <div className="atlas-pins">
      {pins.map(entry => {
        const x = projectX(entry.pin.lon) * camera.k + camera.tx, y = projectY(entry.pin.lat) * camera.k + camera.ty;
        const isSelected = entry.key === selectedKey;
        const classes = ['atlas-pin', entry.active ? '' : 'is-dim', entry.hidden ? 'is-hidden' : '', isSelected ? 'is-sel' : '',
          entry.key === hoverKey && !isSelected ? 'is-hover' : '', x > frame.l + frame.w - LABEL_ROOM ? 'is-flip' : ''].filter(Boolean).join(' ');
        return <button key={entry.key} type="button" tabIndex={-1} className={classes} disabled={disabled} style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
          onClick={() => onChoose(entry.key)} onPointerEnter={() => onHover(entry.key)} onPointerLeave={() => onHover(null)}>
          {isSelected && <i className="atlas-pin-ring" key={selectedKey} />}
          <span className="atlas-pin-dot" />
          <span className="atlas-pin-label"><b data-no-translate>{seatName(entry.pin, language)}</b><small>{entry.sub ? `${entry.label} · ${entry.sub}` : entry.label}</small></span>
        </button>;
      })}
    </div>
    {selected && <div className="atlas-coord atlas-num is-on" data-no-translate>
      <b>{seatName(selected.pin, language)}</b><span>{seatCoordinates(selected.pin, language)}</span>
    </div>}
  </div>;
}

export default memo(AtlasMap);
