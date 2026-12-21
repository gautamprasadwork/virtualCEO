---
title: Production & buildings
---

```js
import {rows, usd, usdShort, num, day, dateAxis, moneyAxis, MONEY_MARGIN, productBars, productCell, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters, filterLabel, byGrain, perGrain, grainTip} from "./components/filters.js";
const prodAll = rows(await FileAttachment("data/production.parquet").parquet());
const realmBuildings = rows(await FileAttachment("data/building_counts.parquet").parquet());
const buildAll = rows(await FileAttachment("data/construction.parquet").parquet());
// construction spend per day comes from the income statement (the ledger only logs the finished job)
const buildCost = rows(await FileAttachment("data/kpi_daily.parquet").parquet())
  .filter((d) => d.construction_spend).map((d) => ({report_day: d.report_day, cost: d.construction_spend}));
const buildings = rows(await FileAttachment("data/buildings.parquet").parquet());
const catalogue = rows(await FileAttachment("data/catalogue.parquet").parquet());
```

```js
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Production & buildings

What your buildings made, for any product (trees, power, rockets…), what that cost, and what was spent building and upgrading. Construction spend comes from the daily income statement; the ledger only records each finished job. **Click a bar** to see the individual runs or jobs.

```js
const f = view(filterBar({days: prodAll.map((d) => d.report_day).concat(buildAll.map((d) => d.report_day), buildCost.map((d) => d.report_day)),
  products: prodAll.map((d) => d.resource_name), qualities: prodAll.map((d) => d.quality)}));
```

```js
f, setPick(null);
```

```js
const p = applyFilters(prodAll, f);
const b = applyFilters(buildAll, {from: f.from, to: f.to});
const bc = applyFilters(buildCost, {from: f.from, to: f.to});
const byProduct = d3.rollups(p, (v) => ({label: v[0].resource_name, product: v[0].resource_name, sector: v[0].sector, kind: "production",
  value: d3.sum(v, (d) => d.cost), units: d3.sum(v, (d) => d.quantity ?? 0), runs: v.length}), (d) => d.resource_name).map(([, o]) => o);
const prodDaily = byGrain(p, f.grain, "cost", (d) => d.resource_name, (d) => ({product: d.resource_name, kind: "production"}))
  .map((o) => ({...o, value: o.v}));
const bcG = byGrain(bc, f.grain, "cost");
const byBuilding = d3.rollups(b, (v) => ({label: v[0].building_name, building: v[0].building_name, kind: "construction",
  jobs: v.length}), (d) => d.building_name).map(([, o]) => o).sort((a, b) => b.jobs - a.jobs);
const latest = d3.max(buildings, (d) => d.snapshot_date);
const nowBuildings = buildings.filter((d) => d.snapshot_date === latest);
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Production spend</h2><span class="big">${usdShort(d3.sum(p, (d) => d.cost))}</span><br>${num(p.length)} production runs</div>
  <div class="card"><h2>Products made</h2><span class="big">${num(byProduct.length)}</span><br>${byProduct.sort((a, b) => b.value - a.value).map((d) => d.product).slice(0, 4).join(", ")}</div>
  <div class="card"><h2>Construction spend</h2><span class="big">${usdShort(d3.sum(bc, (d) => d.cost))}</span><br>${num(b.length)} jobs finished</div>
  <div class="card"><h2>Buildings (latest)</h2><span class="big">${nowBuildings.length ? num(nowBuildings.length) : "–"}</span><br>${nowBuildings.length ? `${nowBuildings.filter((d) => d.is_busy).length} busy now` : "no building list yet"}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(productBars(byProduct, {width, title: "Production spend by product"}), setPick))}</div>
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Production spend ${perGrain(f.grain)}`, subtitle: filterLabel(f), width, height: 280, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, type: "ordinal", scheme: "tableau10"},
    marks: [Plot.rectY(prodDaily, {x: "day", interval: f.grain, y: "value", fill: "product", inset: 1, tip: true, title: (d) => grainTip(d, d.product, usd(d.v))}), Plot.ruleY([0])]
  }), setPick))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: `Construction spend ${perGrain(f.grain)}`, subtitle: "from the income statement", width, height: 280, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(),
    marks: [Plot.rectY(bcG, {x: "day", interval: f.grain, y: "v", fill: "#c05621", inset: 1, tip: true, title: (d) => grainTip(d, "Construction", usd(d.v))}), Plot.ruleY([0])]
  }))}</div>
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: "Jobs finished by building type", subtitle: "click a bar for the jobs", width, height: Math.max(120, 40 + byBuilding.length * 22), marginLeft: 140,
    x: {grid: true, label: null, ticks: Math.max(2, Math.floor(width / 120))},
    y: {label: null, domain: byBuilding.map((d) => d.label)},
    marks: [Plot.barX(byBuilding, {y: "label", x: "jobs", fill: "#c05621", fillOpacity: 0.85, tip: true}), Plot.ruleX([0])]
  }), setPick))}</div>
</div>

```js
const drill = pick == null ? [] :
  pick.kind === "construction" ? b.filter((d) => d.building_name === pick.building) :
  p.filter((d) => d.resource_name === pick.product && (!pick.report_day || (d.report_day >= pick.report_day && d.report_day <= (pick.report_day_to ?? pick.report_day))));
const isBuild = pick?.kind === "construction";
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar above to list the runs or jobs here.</p>`
  : html`<div class="card">${drillHeader(`${isBuild ? pick.building : pick.product}${pick.report_day ? " · " + pick.report_day : ""} · ${num(drill.length)} ${isBuild ? "jobs finished" : "runs · " + usd(d3.sum(drill, (d) => d.cost))}`, () => setPick(null))}
    ${isBuild
      ? dataTable(drill, {filename: `construction-${pick.building}`, columns: ["ts", "building_name", "building_level", "description"],
          header: {ts: "Time", building_name: "Building", building_level: "Level", description: "Description"},
          format: {ts: shortDate}, sort: "ts", reverse: true, rows: 12})
      : dataTable(drill, {filename: `production-${pick.product}`, columns: ["ts", "building_name", "resource_name", "quality", "quantity", "cost", "description"],
          header: {ts: "Time", building_name: "Building", resource_name: "Product", quality: "Q", quantity: "Units", cost: "Cost", description: "Description"},
          format: {ts: shortDate, resource_name: productCell, quantity: num, cost: usd}, sort: "ts", reverse: true, rows: 12})}</div>`);
```

## All production runs

```js
dataTable(p, {filename: "production-runs",
  columns: ["ts", "building_name", "resource_name", "quality", "quantity", "cost", "description"],
  header: {ts: "Time", building_name: "Building", resource_name: "Product", quality: "Q", quantity: "Units", cost: "Cost", description: "Description"},
  format: {ts: shortDate, resource_name: productCell, quantity: num, cost: usd}, sort: "ts", reverse: true
})
```

## Buildings now

```js
nowBuildings.length
  ? dataTable(nowBuildings, {filename: "buildings",
      columns: ["building_name", "building_category", "level", "is_busy", "busy_with", "busy_until", "selling_product", "selling_units", "selling_price"],
      header: {building_name: "Building", building_category: "Type", level: "Level", is_busy: "Busy", busy_with: "Working on", busy_until: "Until", selling_product: "Selling", selling_units: "Units", selling_price: "Price"},
      format: {busy_until: shortDate, selling_price: usd, selling_units: num}, sort: "level", reverse: true})
  : html`<p class="hint">No building list yet. It comes from simcotools.com with the daily build.</p>`
```

## How crowded each business is

How many buildings of each type exist in the whole realm (public counts from simcotools.com, latest day) and how many are yours. A large count means many competitors selling or making the same thing.

```js
dataTable(realmBuildings, {filename: "buildings-in-realm",
  columns: ["building_name", "buildings_in_realm", "share", "yours"],
  header: {building_name: "Building", buildings_in_realm: "In the realm", share: "Share of all buildings", yours: "Yours"},
  format: {buildings_in_realm: num, share: (v) => d3.format(".1%")(v), yours: num}, sort: "buildings_in_realm", reverse: true, rows: 12})
```

## Product catalogue

Every product in the game: what it needs per unit (its recipe), which building makes it and which store sells it. Search by name, input or building.

```js
const catSearch = view(Inputs.search(catalogue, {placeholder: "Search products, inputs, buildings…"}));
```

```js
dataTable(catSearch, {filename: "product-catalogue",
  columns: ["product_name", "sector", "recipe", "made_in", "sold_in", "units_per_hour_level1", "transport_per_unit", "is_exchange_tradable", "season"],
  header: {product_name: "Product", sector: "Sector", recipe: "Needs per unit", made_in: "Made in", sold_in: "Sold in", units_per_hour_level1: "Units / hour (level 1)", transport_per_unit: "Transport", is_exchange_tradable: "On exchange", season: "Season"},
  format: {product_name: productCell, units_per_hour_level1: (v) => d3.format(",.4~f")(v)}, sort: "product_name", rows: 15, layout: "auto"
})
```
