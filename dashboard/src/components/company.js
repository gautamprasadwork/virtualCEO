// Pieces of the company page: the buildings map and the milestone track.
import {html} from "npm:htl";

// small original building drawings (viewBox 0 0 60 50), chosen by building type, else by category
const BUILDING = {
  "Launch pad": `<rect x="6" y="40" width="48" height="6" fill="#718096"/><path d="M14 40V16h4v24M42 40V16h-4v24" stroke="#4A5568" stroke-width="2"/>
    <path d="M30 6c4 4 5 9 5 14v16H25V20c0-5 1-10 5-14z" fill="#EDF2F7" stroke="#4A5568" stroke-width="1.2"/><path d="M30 6c2 2 3 4 4 7h-8c1-3 2-5 4-7z" fill="#E53E3E"/>
    <path d="M25 30l-4 6h4zM35 30l4 6h-4z" fill="#E53E3E"/>`,
  "Sales offices": `<rect x="18" y="6" width="24" height="40" fill="#5A7FA8" stroke="#2C4A6E" stroke-width="1.2"/>
    ${[10, 17, 24, 31, 38].map((y) => `<rect x="22" y="${y}" width="6" height="4" fill="#BEE3F8"/><rect x="32" y="${y}" width="6" height="4" fill="#BEE3F8"/>`).join("")}
    <rect x="8" y="26" width="10" height="20" fill="#7B9CC2" stroke="#2C4A6E"/><rect x="42" y="30" width="10" height="16" fill="#7B9CC2" stroke="#2C4A6E"/>`,
  "Restaurant": `<rect x="10" y="20" width="40" height="26" fill="#FFF5E6" stroke="#9C4221" stroke-width="1.2"/>
    <path d="M8 20h44l-4-8H12z" fill="#E53E3E"/><path d="M14 12v8M22 12v8M30 12v8M38 12v8M46 12v8" stroke="#fff" stroke-width="2.5"/>
    <rect x="16" y="28" width="10" height="8" fill="#BEE3F8" stroke="#9C4221"/><rect x="34" y="28" width="9" height="18" fill="#9C4221"/>`,
  "Mine": `<path d="M4 46 22 14l10 12 6-8 18 28z" fill="#A0AEC0" stroke="#4A5568" stroke-width="1.2"/><path d="M24 46c0-8 3-12 6-12s6 4 6 12z" fill="#2D3748"/>
    <path d="M26 38l8 0M30 34v12" stroke="#C05621" stroke-width="1.5"/>`,
  "Xmas market": `<path d="M8 22 30 8l22 14z" fill="#C53030"/><rect x="11" y="22" width="38" height="24" fill="#FFF5F5" stroke="#9B2C2C" stroke-width="1.2"/>
    <path d="M30 26l6 8h-3l5 7H22l5-7h-3z" fill="#2F855A"/><circle cx="16" cy="25" r="1.5" fill="#F6E05E"/><circle cx="44" cy="25" r="1.5" fill="#F6E05E"/>`,
  production: `<path d="M6 46V24l12 7v-7l12 7v-7l12 7V12h8v34z" fill="#CBD5E0" stroke="#4A5568" stroke-width="1.2"/><rect x="44" y="6" width="4" height="7" fill="#718096"/>
    <rect x="12" y="36" width="6" height="5" fill="#90CDF4"/><rect x="24" y="36" width="6" height="5" fill="#90CDF4"/>`,
  sales: `<rect x="8" y="22" width="44" height="24" fill="#F7FAFC" stroke="#2C5282" stroke-width="1.2"/><path d="M6 22h48l-3-8H9z" fill="#3182CE"/>
    <rect x="13" y="28" width="16" height="10" fill="#BEE3F8" stroke="#2C5282"/><rect x="35" y="28" width="10" height="18" fill="#2C5282"/>`,
  research: `<rect x="10" y="26" width="40" height="20" fill="#E9D8FD" stroke="#553C9A" stroke-width="1.2"/><path d="M14 26a16 16 0 0 1 32 0z" fill="#B794F4" stroke="#553C9A" stroke-width="1.2"/>
    <rect x="26" y="34" width="8" height="12" fill="#553C9A"/>`,
  seasonal: `<path d="M8 22 30 8l22 14z" fill="#DD6B20"/><rect x="11" y="22" width="38" height="24" fill="#FFFAF0" stroke="#9C4221" stroke-width="1.2"/>`,
  recreation: `<circle cx="22" cy="24" r="12" fill="#48BB78"/><circle cx="38" cy="28" r="9" fill="#38A169"/><rect x="21" y="34" width="3" height="12" fill="#744210"/><rect x="37" y="36" width="3" height="10" fill="#744210"/>`,
  other: `<rect x="14" y="10" width="32" height="36" fill="#E2E8F0" stroke="#4A5568" stroke-width="1.2"/>${[16, 24, 32].map((y) => `<rect x="19" y="${y}" width="8" height="5" fill="#90CDF4"/><rect x="33" y="${y}" width="8" height="5" fill="#90CDF4"/>`).join("")}`
};
const STATUS = {
  b: ["Under construction", "#DD6B20"], p: ["Producing", "#2F855A"], s: ["Selling", "#2F855A"], r: ["Researching", "#2F855A"],
  busy: ["Working", "#2F855A"], idle: ["Idle", "#A0AEC0"]
};

function artNode(markup) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 60 50");
  svg.setAttribute("class", "plot-art");
  svg.innerHTML = markup;
  return svg;
}

/** A small drawn site plan: every building on a plot, with its fixed number, level and status. */
export function buildingsMap(buildings) {
  const status = (b) => STATUS[b.is_busy ? (b.busy_with in STATUS ? b.busy_with : "busy") : "idle"];
  const tiles = buildings.map((b) => {
    const [label, color] = status(b);
    const art = BUILDING[b.type] ?? BUILDING[b.category] ?? BUILDING.other;
    return html`<div class="plot" title="${b.no} · ${b.type} · level ${b.level} · ${label}">
      ${artNode(art)}
      <div class="plot-no">${b.no}</div>
      <div class="plot-meta"><span class="lvl">L${b.level}</span><span class="dot" style="background:${color}"></span>${label}</div>
    </div>`;
  });
  const counts = {};
  for (const b of buildings) counts[status(b)[0]] = (counts[status(b)[0]] ?? 0) + 1;
  return html`<div class="site">
    <div class="site-grid">${tiles}</div>
    <div class="site-legend">${Object.entries(counts).map(([k, n]) => html`<span><span class="dot" style="background:${Object.values(STATUS).find((s) => s[0] === k)?.[1]}"></span>${n} ${k.toLowerCase()}</span>`)}</div>
  </div>`;
}

const KIND = {start: ["★", "#16424C"], line: ["◆", "#2B6CB0"], value: ["$", "#2F855A"], level: ["▲", "#B7791F"], rank: ["#", "#805AD5"], info: ["•", "#718096"]};
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Milestones as a horizontal track, oldest left, newest right; scrolls sideways on small screens. */
export function milestoneTrack(story) {
  return html`<div class="track"><div class="track-line"></div>${story.map((s) => {
    const [sym, color] = KIND[s.kind] ?? KIND.info;
    return html`<div class="stop">
      <div class="stop-date">${MON[+s.day.slice(5, 7) - 1]} ${+s.day.slice(8, 10)}</div>
      <div class="stop-dot" style="background:${color}">${sym}</div>
      <div class="stop-title">${s.title}</div>${s.text ? html`<div class="stop-text">${s.text}</div>` : ""}
    </div>`;
  })}</div>`;
}
