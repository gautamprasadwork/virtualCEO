import * as Inputs from "npm:@observablehq/inputs";
import * as Plot from "npm:@observablehq/plot";
import {format, csvFormat} from "npm:d3";
import {html} from "npm:htl";
import {iconUri, productLabel, SECTOR_COLOR} from "./icons.js";

export const rows = (table) => table.toArray().map((r) => r.toJSON());
const ok = (v) => v != null && !Number.isNaN(v);
export const usd = (v) => (!ok(v) ? "–" : format(Math.abs(v) < 100 && v % 1 ? "$,.3~f" : "$,.0f")(v));
export const usdShort = (v) => (!ok(v) ? "–" : (v < 0 ? "−$" : "$") + format(".3~s")(Math.abs(v)).replace("G", "B"));
export const pct = (v) => (!ok(v) ? "–" : format("+.1%")(v));
export const pct0 = (v) => (!ok(v) ? "–" : format(".1%")(v));
export const num = (v) => (!ok(v) ? "–" : format(",.0f")(v));

/** 'YYYY-MM-DD' -> Date at UTC midnight (keeps day boundaries exact). */
export const day = (s) => new Date(s + "T00:00:00Z");

/** Shared axis settings so labels never collide. */
export const dateAxis = (width) => ({
  type: "utc", label: null, tickFormat: "%b %-d",
  ticks: Math.max(2, Math.floor(width / 85))   // ~one label per 85px
});
export const moneyAxis = (extra = {}) => ({
  grid: true, label: null, tickFormat: (v) => usdShort(v), ticks: 5, ...extra
});
export const MONEY_MARGIN = 62;

/** Date-range picker over a list of 'YYYY-MM-DD' strings. Value: {from: Date, to: Date}. */
export function dateRange(dates) {
  const sorted = [...new Set(dates.filter(Boolean))].sort();
  const lo = sorted[0], hi = sorted.at(-1);
  return Inputs.form({
    from: Inputs.date({label: "From", value: lo, min: lo, max: hi}),
    to: Inputs.date({label: "To", value: hi, min: lo, max: hi})
  });
}
export const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
export const inRange = (s, r) => s >= iso(r.from) && s <= iso(r.to);

/** Inputs.table formatter: icon + product name (rows must carry `sector`). */
export const productCell = (name, i, data) => productLabel(name, data?.[i]?.sector);

/**
 * Horizontal bar chart of product totals with an icon in front of each label.
 * data: [{label, product, sector, value}]
 */
export function productBars(data, {width, title, height, valueFormat = usdShort, limit = 12} = {}) {
  const top = [...data].map((d) => ({...d, label: d.label ?? "(no product)"})).sort((a, b) => b.value - a.value).slice(0, limit);
  const longest = Math.max(...top.map((d) => d.label.length), 6);
  const marginLeft = Math.min(200, 30 + longest * 6.5);
  return Plot.plot({
    title, width, height: height ?? 40 + top.length * 26, marginLeft, marginRight: 50,
    x: {grid: true, label: null, tickFormat: valueFormat, ticks: Math.max(2, Math.floor(width / 120))},
    y: {label: null, domain: top.map((d) => d.label), tickPadding: 24, tickSize: 0},
    marks: [
      Plot.barX(top, {y: "label", x: "value", fill: (d) => SECTOR_COLOR[d.sector] ?? "#4a5568", fillOpacity: 0.85, tip: true}),
      Plot.image(top, {y: "label", frameAnchor: "left", dx: -12, src: (d) => iconUri(d.product, d.sector), width: 16}),
      Plot.text(top, {y: "label", x: "value", text: (d) => valueFormat(d.value), dx: 4, textAnchor: "start", fontSize: 10}),
      Plot.ruleX([0])
    ],
  });
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** '2026-12-08' -> 'Dec 8', '2026-12-08 14:05' -> 'Dec 8 14:05' (compact table cells). */
export const shortDate = (s) => (!s ? "–" : `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}${s.length > 10 ? " " + s.slice(11, 16) : ""}`);

/** Save rows as a CSV file in the browser. Columns keep their database names. */
export function downloadCsv(data, columns, filename = "data") {
  const cols = columns ?? Object.keys(data[0] ?? {});
  const clean = data.map((d) => Object.fromEntries(cols.map((c) => [c, typeof d[c] === "bigint" ? Number(d[c]) : d[c]])));
  const blob = new Blob([csvFormat(clean, cols)], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Table with a row count and a "Download CSV" button above it (CSV = every row, unformatted). */
export function dataTable(data, {filename = "data", columns, ...options} = {}) {
  const table = Inputs.table(data, {columns, ...options});
  const button = html`<button type="button" class="csv-button">Download CSV</button>`;
  button.onclick = () => downloadCsv(data, columns, filename);
  return html`<div class="data-table"><div class="table-tools"><span>${format(",")(data.length)} rows</span>${button}</div>${table}</div>`;
}

/**
 * Make a chart clickable: clicking a mark calls set(datum).
 * The chart's marks must have tip: true (that is what tells Plot which datum is under the pointer).
 */
export function pickable(figure, set) {
  figure.classList.add("pickable");
  figure.addEventListener("click", () => { if (figure.value != null) set(figure.value); });
  return figure;
}

/** Heading and clear button for a drill-down table. */
export function drillHeader(text, clear) {
  const b = html`<button type="button" class="csv-button">Clear selection</button>`;
  b.onclick = clear;
  return html`<div class="drill-head"><span>${text}</span>${b}</div>`;
}
