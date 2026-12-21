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
    for (const k of ["from", "to", "product", "quality", "partner"]) if (p.has(k)) s[k] = p.get(k);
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
      if (val && val !== ALL_PRODUCTS && val !== ALL_Q) u.searchParams.set(k, val); else u.searchParams.delete(k);
    }
    history.replaceState(history.state, "", u);
  } catch {}
}

/**
 * Filter bar. Pass the values that exist on this page; leave an option out to hide that filter.
 *   filterBar({days, products, qualities, partners: true})
 * Value: {from, to, product?, quality?, partner?}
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

  const form = Inputs.form(fields);
  const reset = html`<button type="button" class="filter-reset">Reset filters</button>`;
  reset.onclick = () => {
    fields.from.value = lo; fields.to.value = hi;
    if (fields.product) fields.product.value = ALL_PRODUCTS;
    if (fields.quality) fields.quality.value = ALL_Q;
    if (fields.partner) fields.partner.value = "";
    for (const f of Object.values(fields)) f.dispatchEvent(new Event("input", {bubbles: true}));
  };
  const wrap = html`<div class="filter-bar">${form}${reset}</div>`;
  // Only the reader's own changes are saved: a page whose data covers fewer days
  // shows the nearest dates it has, without overwriting the choice for other pages.
  wrap.value = form.value;
  form.addEventListener("input", () => { wrap.value = form.value; save(form.value); wrap.dispatchEvent(new Event("input", {bubbles: true})); });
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
