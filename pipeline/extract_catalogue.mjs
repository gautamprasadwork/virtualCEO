// Refresh the game catalogue seeds (products, recipes, building types, what each store sells)
// from the game's PUBLIC static web files. Run by hand when the game adds products; no game API is called.
//
//   1. Download the two static files the Encyclopedia page loads (browser dev tools → Network):
//        https://www.simcompanies.com/static/bundle/assets/index-<hash>.js
//        https://www.simcompanies.com/static/js/lang7/en.<hash>.json
//   2. node pipeline/extract_catalogue.mjs <index.js> <en.json>
//   3. Review the diff in transform/seeds/ and commit.
//
// The bundle holds the catalogue as plain object literals; they are located by their shape
// (an object keyed 1, 2, 3… whose values start with dbLetter), so minified names can change freely.
import fs from "node:fs";
import vm from "node:vm";

const [bundlePath, langPath] = process.argv.slice(2);
if (!bundlePath || !langPath) { console.error("usage: node extract_catalogue.mjs <index.js> <en.json>"); process.exit(1); }
const src = fs.readFileSync(bundlePath, "utf8");
const en = JSON.parse(fs.readFileSync(langPath, "utf8"));
const SEEDS = new URL("../transform/seeds/", import.meta.url);

function literalAt(start) {                       // the {...} or [...] that starts at `start`
  let depth = 0, str = null;
  for (let j = start; j < src.length; j++) {
    const ch = src[j];
    if (str) { if (ch === "\\") { j++; continue; } if (ch === str) str = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { str = ch; continue; }
    if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") { depth--; if (depth === 0) return src.slice(start, j + 1); }
  }
  throw new Error("unbalanced literal");
}
const evalLiteral = (text) => vm.runInNewContext("(" + text + ")", Object.create(null), {timeout: 2000});

// Every object literal keyed 1: {dbLetter: 1, ...}; the resource one has producedFrom, the building one costUnits.
const catalogues = [...src.matchAll(/=\{1:\{dbLetter:1,/g)].map((m) => evalLiteral(literalAt(m.index + 1)));
const resources = catalogues.find((c) => c[1].producedFrom !== undefined);
const buildings = catalogues.find((c) => c[1].costUnits !== undefined);
// What each store sells: an object like {...,50:[67,144,150],...} next to AVERAGE_SALARY constants.
const salesAt = src.search(/=\{\d+:\[[\d,]+\](,\d+:\[[\d,]+\])+\}/);
const sales = evalLiteral(literalAt(src.indexOf("{", salesAt)));
if (!resources || !buildings || !sales[50]) throw new Error("catalogue not found: the bundle layout changed");

const old = new Map(fs.readFileSync(new URL("lookup_products.csv", SEEDS), "utf8").trim().split("\n").slice(1)
  .map((l) => l.match(/^(\d+),"?([^"]*)"?,(.*)$/)).filter(Boolean).map((m) => [m[1], {name: m[2], sector: m[3]}]));
const csv = (rows) => rows.map((r) => r.map((v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",")).join("\n") + "\n";
const soldIn = new Map(Object.entries(sales).flatMap(([b, ids]) => ids.map((id) => [String(id), b])));

const products = [["resource_id", "resource_name", "sector", "made_in_building_type_id", "sold_in_building_type_id",
  "units_per_hour_level1", "transport_per_unit", "is_exchange_tradable", "is_research", "production_season", "retail_season"]];
for (const [id, r] of Object.entries(resources).sort((a, b) => a[0] - b[0])) {
  const o = old.get(id);
  products.push([id, o?.name ?? en[`be-re-${id}`] ?? `Product ${id}`, o?.sector ?? (r.retailSeason || r.productionSeason ? "Seasonal" : ""),
    r.producedAt || null, soldIn.get(id) ?? null, r.producedPerHourRaw, r.transportation, r.isExchangeTradable, r.isResearch,
    r.productionSeason, r.retailSeason]);
}
const inputs = [["product_id", "input_product_id", "quantity_per_unit"]];
for (const [id, r] of Object.entries(resources)) for (const [inp, q] of Object.entries(r.producedFrom)) inputs.push([id, inp, q]);
const btypes = [["building_type_id", "building_type_name", "category", "construction_units", "build_hours", "salary_modifier"]];
for (const [id, b] of Object.entries(buildings).sort((a, b) => a[0] - b[0]))
  btypes.push([id, en[`be-bl-${id}`] ?? `Building ${id}`, b.category, b.costUnits, b.buildDuration / 3600, b.salaryModifier]);

fs.writeFileSync(new URL("lookup_products.csv", SEEDS), csv(products));
fs.writeFileSync(new URL("lookup_product_inputs.csv", SEEDS), csv(inputs));
fs.writeFileSync(new URL("lookup_building_types.csv", SEEDS), csv(btypes));
console.log(`products ${products.length - 1}, recipe lines ${inputs.length - 1}, building types ${btypes.length - 1}`);
