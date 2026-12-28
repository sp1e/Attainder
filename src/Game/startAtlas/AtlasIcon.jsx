// The Atlas start screen's icons: one authored set, 24-unit grid, 1.6 stroke, round joins.
// The draft drew them as SVG symbols; here each is a small path list.
const PATHS = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  sun: <><circle cx="12" cy="12" r="3.8" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  refresh: <path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3L20 15.5M20 20v-4.5h-4.5" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  up: <path d="M6 15l6-6 6 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  play: <path d="M8 5.5v13l11-6.5z" />,
  archive: <path d="M4 6.5h16V10H4zM5.5 10v9h13v-9M10 14h4" />,
  more: <><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>,
  clone: <><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></>,
  export: <path d="M12 4v11M7.5 8.5L12 4l4.5 4.5M5 14v4.5h14V14" />,
  import: <path d="M12 15V4M7.5 10.5L12 15l4.5-4.5M5 14v4.5h14V14" />,
  edit: <path d="M5 19h3.5L18.5 9 15 5.5 5 15.5zM13.5 7l3.5 3.5" />,
  scroll: <path d="M7 4.5h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9 9h6M9 12.5h6M9 16h3.5" />,
  people: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.5-3.2 2.7-5 5.5-5s5 1.8 5.5 5" /><circle cx="17" cy="9.8" r="2.3" /><path d="M16.5 14.2c2.4.1 3.9 1.6 4.3 4.3" /></>,
  person: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.7-4 3.5-6 7-6s6.3 2 7 6" /></>,
  brand: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="3.8" ry="9" /><path d="M3 12h18" /><circle className="atlas-i-dot" cx="16.6" cy="8.2" r="1.6" /></>,
};

export default function AtlasIcon({ name, className = '' }) {
  return <svg className={`atlas-i ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{PATHS[name]}</svg>;
}
