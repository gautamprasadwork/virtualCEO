import * as Inputs from "npm:@observablehq/inputs";
import {format} from "npm:d3";

export const rows = (table) => table.toArray().map((r) => r.toJSON());
export const usd = (v) => (v == null || Number.isNaN(v) ? "–" : format(Math.abs(v) < 100 && v % 1 ? "$,.3~f" : "$,.0f")(v));
export const usdShort = (v) => (v == null || Number.isNaN(v) ? "–" : format("$.3~s")(v).replace("G", "B"));
export const pct = (v) => (v == null || Number.isNaN(v) ? "–" : format("+.1%")(v));
export const pct0 = (v) => (v == null || Number.isNaN(v) ? "–" : format(".1%")(v));
export const num = (v) => (v == null || Number.isNaN(v) ? "–" : format(",.0f")(v));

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
