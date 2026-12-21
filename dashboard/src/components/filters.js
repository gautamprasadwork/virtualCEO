// One filter bar used on every page. The choice is kept in the address bar
// (so a filtered view can be shared as a link) and for the browser tab
// (so it carries over when you move between pages).
import * as Inputs from "npm:@observablehq/inputs";
import {html} from "npm:htl";

const KEY = "vceo-filters";
const ALL_PRODUCTS = "All products";
const ALL_Q = "All qualities";
export const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);

function stored() {
  let s = {};
  try { s = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {}; } catch {}
  try {
    const p = new URLSearchParams(location.search);
    for (const k of ["from", "to", "product", "quality", "partner", "grain"]) if (p.has(k)) s[k] = p.get(k);
  } catch {}
  return s;
}

function save(v) {
  const s = {...stored()};
  for (const [k, x] of Object.entries(v)) s[k] = iso(x);
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  try {
    const u = new URL(location.href);
    for (const [k, x] of Object.entries(v)) {
      const val = iso(x);
      if (val && val !== ALL_PRODUCTS && val !== ALL_Q && !(k === "grain" && val === "day")) u.searchParams.set(k, val); else u.searchParams.delete(k);
    }
    history.replaceState(history.state, "", u);
  } catch {}
}

/**
 * Filter bar. Pass the values that exist on this page; leave an option out to hide that filter.
 *   filterBar({days, products, qualities, partners: true})
 * Value: {from, to, grain, product?, quality?, partner?}  (grain = "day" | "week" | "month")
 * Quick buttons above the fields: Last 7 days, Last 30 days, All, one button per month in the data,
 * and Group by Day / Week / Month for the charts.
 */
export function filterBar({days, products, qualities, partners = false} = {}) {
  const s = stored();
  const sorted = [...new Set(days.filter(Boolean))].sort();
  const lo = sorted[0], hi = sorted.at(-1);
  const pickDay = (v, d) => (v && v >= lo && v <= hi ? v : d);
  const fields = {
    from: Inputs.date({label: "From", value: pickDay(s.from, lo), min: lo, max: hi}),
    to: Inputs.date({label: "To", value: pickDay(s.to, hi), min: lo, max: hi})
  };
  if (products) {
    const list = [...new Set(products.filter(Boolean))].sort();
    fields.product = Inputs.select([ALL_PRODUCTS, ...list], {label: "Product", value: list.includes(s.product) ? s.product : ALL_PRODUCTS});
  }
  if (qualities) {
    const list = [...new Set(qualities.filter((q) => q != null))].sort((a, b) => a - b).map((q) => `Q${q}`);
    fields.quality = Inputs.select([ALL_Q, ...list], {label: "Quality", value: list.includes(s.quality) ? s.quality : ALL_Q});
  }
  if (partners) fields.partner = Inputs.text({label: "Partner", placeholder: "name contains…", value: s.partner ?? ""});

  fields.grain = Inputs.radio(new Map([["Day", "day"], ["Week", "week"], ["Month", "month"]]), {label: "Group by", value: ["day", "week", "month"].includes(s.grain) ? s.grain : "day"});

  const form = Inputs.form(fields);
  const setDates = (a, b) => {
    fields.from.value = a < lo ? lo : a; fields.to.value = b > hi ? hi : b;
    fields.from.dispatchEvent(new Event("input", {bubbles: true}));
  };
  const quick = [["Last 7 days", () => setDates(addDays(hi, -6), hi)], ["Last 30 days", () => setDates(addDays(hi, -29), hi)], ["All", () => setDates(lo, hi)]];
  const months = [...new Set(sorted.map((d) => d.slice(0, 7)))];
  for (const m of months) quick.push([new Date(m + "-01T00:00:00Z").toLocaleDateString("en-GB", {month: "short", year: "numeric", timeZone: "UTC"}),
    () => setDates(m + "-01", addDays(addDays(m + "-28", 7).slice(0, 7) + "-01", -1))]);
  const buttons = html`<div class="quick-range">${quick.map(([label, go], i) => {
    const b = html`<button type="button" class="quick${i === 3 ? " first-month" : ""}">${label}</button>`;
    b.onclick = go;
    return b;
  })}</div>`;
  const mark = () => {
    const f = iso(form.value.from), t = iso(form.value.to);
    const active = [[addDays(hi, -6), hi], [addDays(hi, -29) < lo ? lo : addDays(hi, -29), hi], [lo, hi],
      ...months.map((m) => [m + "-01" < lo ? lo : m + "-01", (() => { const e = addDays(addDays(m + "-28", 7).slice(0, 7) + "-01", -1); return e > hi ? hi : e; })()])];
    [...buttons.children].forEach((b, i) => b.classList.toggle("on", active[i][0] === f && active[i][1] === t));
  };
  const reset = html`<button type="button" class="filter-reset">Reset filters</button>`;
  reset.onclick = () => {
    fields.grain.value = "day";
    fields.from.value = lo; fields.to.value = hi;
    if (fields.product) fields.product.value = ALL_PRODUCTS;
    if (fields.quality) fields.quality.value = ALL_Q;
    if (fields.partner) fields.partner.value = "";
    for (const f of Object.values(fields)) f.dispatchEvent(new Event("input", {bubbles: true}));
  };
  const wrap = html`<div class="filter-bar">${buttons}${form}${reset}</div>`;
  // Only the reader's own changes are saved: a page whose data covers fewer days
  // shows the nearest dates it has, without overwriting the choice for other pages.
  wrap.value = form.value;
  mark();
  form.addEventListener("input", () => { wrap.value = form.value; mark(); save(form.value); wrap.dispatchEvent(new Event("input", {bubbles: true})); });
  return wrap;
}

/** Keep rows that match the filter. Column names can be changed per table. */
export function applyFilters(rows, f, {day = "report_day", product = "resource_name", quality = "quality", partner = "partner_name"} = {}) {
  const from = iso(f.from), to = iso(f.to), part = (f.partner ?? "").trim().toLowerCase();
  return rows.filter((d) =>
    (!day || (d[day] >= from && d[day] <= to)) &&
    (!f.product || f.product === ALL_PRODUCTS || d[product] === f.product) &&
    (!f.quality || f.quality === ALL_Q || `Q${d[quality]}` === f.quality) &&
    (!part || String(d[partner] ?? "").toLowerCase().includes(part)));
}

/** Short text describing the active filter, for chart subtitles. */
export function filterLabel(f) {
  const bits = [`${iso(f.from)} → ${iso(f.to)}`];
  if (f.product && f.product !== ALL_PRODUCTS) bits.push(f.product);
  if (f.quality && f.quality !== ALL_Q) bits.push(f.quality);
  if (f.partner) bits.push(`partner “${f.partner}”`);
  return bits.join(" · ");
}

/** Add n days to an ISO date (YYYY-MM-DD). */
export function addDays(isoDay, n) {
  const t = new Date(iso(isoDay) + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** First day of the day / week (Monday) / month that an ISO date falls in. */
export function bucketStart(isoDay, grain = "day") {
  const d = iso(isoDay);
  if (grain === "month") return d.slice(0, 7) + "-01";
  if (grain === "week") { const t = new Date(d + "T00:00:00Z"); return addDays(d, -((t.getUTCDay() + 6) % 7)); }
  return d;
}
/** Last day of the bucket that starts on `start`. */
export function bucketEnd(start, grain = "day") {
  if (grain === "month") return addDays(addDays(start.slice(0, 8) + "28", 7).slice(0, 7) + "-01", -1);
  if (grain === "week") return addDays(start, 6);
  return start;
}

/**
 * Sum `value` per time bucket (and per `key`, if given). Each result row carries
 * report_day / report_day_to (the bucket's first and last day) so a click can list its rows,
 * `day` (a Date for the x axis) and `v` (the sum).
 */
export function byGrain(rows, grain, value, key = () => "", extra = () => ({})) {
  const m = new Map();
  for (const r of rows) {
    const v = typeof value === "function" ? value(r) : r[value];
    if (v == null || Number.isNaN(v)) continue;
    const start = bucketStart(r.report_day, grain), k = key(r);
    const id = start + "|" + k;
    const o = m.get(id) ?? {report_day: start, report_day_to: bucketEnd(start, grain), day: new Date(start + "T00:00:00Z"), key: k, v: 0, ...extra(r)};
    o.v += v; m.set(id, o);
  }
  return [...m.values()].sort((a, b) => (a.report_day < b.report_day ? -1 : 1));
}

/** Last value per time bucket, for balances such as company value or cash. */
export function lastByGrain(rows, grain) {
  const m = new Map();
  for (const r of rows) m.set(bucketStart(r.report_day, grain), r);
  return [...m.entries()].map(([start, r]) => ({...r, day: new Date(start + "T00:00:00Z"), report_day_to: bucketEnd(start, grain)}));
}

/** Label for a bucket, for chart titles: "per day" / "per week" / "per month". */
export const perGrain = (grain) => ({day: "per day", week: "per week", month: "per month"})[grain] ?? "per day";

/** Hover text for a bar made by byGrain: "Contracts · 16 Nov – 22 Nov · $3,757,834". */
export function grainTip(d, name, value) {
  const f = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", {day: "numeric", month: "short", timeZone: "UTC"});
  const when = d.report_day === d.report_day_to ? f(d.report_day) : `${f(d.report_day)} – ${f(d.report_day_to)}`;
  return [name, when, value].filter(Boolean).join("\n");
}
