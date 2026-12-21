---
title: Stores
---

```js
import {rows, usd, usdShort, pct0, num, day, dateAxis, moneyAxis, MONEY_MARGIN, productBars, productCell, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters, filterLabel, byGrain, perGrain, grainTip} from "./components/filters.js";
import {vsMarket, VS_HEADER} from "./components/market.js";
const all = rows(await FileAttachment("data/retail_sales.parquet").parquet());
const allVs = rows(await FileAttachment("data/vs_market.parquet").parquet()).filter((d) => d.channel === "store");
```

```js
// The bar or dot the reader clicked (null = nothing selected).
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Stores (retail)

Sales from your own shops, for any product. The game pays store revenue in small instalments and does not export units, so units = revenue ÷ price (kept as fractions) and cost of goods sold scales with them. Gross profit = revenue − cost of goods sold, before store wages. **Click a bar** to see the sales behind it.

```js
const f = view(filterBar({days: all.map((d) => d.report_day), products: all.map((d) => d.resource_name), qualities: all.map((d) => d.quality)}));
```

```js
f, setPick(null); // a new filter clears the old selection
```

```js
const r = applyFilters(all, f);
const key = (d) => `${d.resource_name} Q${d.quality}`;
const byQ = d3.rollups(r, (v) => ({
  label: key(v[0]), product: v[0].resource_name, sector: v[0].sector, quality: v[0].quality,
  units: d3.sum(v, (d) => d.units), revenue: d3.sum(v, (d) => d.revenue),
  cogs: d3.sum(v, (d) => d.cogs), profit: d3.sum(v, (d) => d.gross_profit)
}), key).map(([, o]) => ({...o, margin: o.profit / o.revenue, price: o.revenue / o.units,
  unit_cost: o.cogs / o.units, profit_per_unit: o.profit / o.units}));
const daily = byGrain(r, f.grain, "gross_profit", key, (d) => ({label: key(d), product: d.resource_name, quality: d.quality}))
  .map((o) => ({...o, profit: o.v}));
```


<div class="grid grid-cols-4">
  <div class="card"><h2>Store revenue</h2><span class="big">${usdShort(d3.sum(r, (d) => d.revenue))}</span></div>
  <div class="card"><h2>Gross profit</h2><span class="big">${usdShort(d3.sum(r, (d) => d.gross_profit))}</span></div>
  <div class="card"><h2>Margin</h2><span class="big">${pct0(d3.sum(r, (d) => d.gross_profit) / d3.sum(r, (d) => d.revenue))}</span></div>
  <div class="card"><h2>Units sold</h2><span class="big">${num(d3.sum(r, (d) => d.units))}</span><br>${new Set(r.map((d) => d.resource_name)).size} product(s)</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(productBars(byQ.map((d) => ({...d, value: d.profit_per_unit})),
    {width, title: "Gross profit per unit, by product & quality"}), setPick))}</div>
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Gross profit ${perGrain(f.grain)}, by product & quality`, subtitle: filterLabel(f), width, height: 280, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, type: "ordinal", scheme: "tableau10"},
    marks: [Plot.rectY(daily, {x: "day", interval: f.grain, y: "profit", fill: "label", inset: 1, tip: true, title: (d) => grainTip(d, d.label, usd(d.v))}), Plot.ruleY([0])]
  }), setPick))}</div>
</div>

```js
const drill = pick == null ? [] : r.filter((d) => d.resource_name === pick.product && d.quality === pick.quality &&
  (!pick.report_day || (d.report_day >= pick.report_day && d.report_day <= (pick.report_day_to ?? pick.report_day))));
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar above to list the individual store sales here.</p>`
  : html`<div class="card">${drillHeader(`${pick.label}${pick.report_day ? " · " + pick.report_day + (pick.report_day_to && pick.report_day_to !== pick.report_day ? " – " + pick.report_day_to : "") : ""} · ${num(drill.length)} payouts · gross profit ${usd(d3.sum(drill, (d) => d.gross_profit))}`, () => setPick(null))}
    ${dataTable(drill, {filename: `store-sales-${pick.product}-Q${pick.quality}`,
      columns: ["ts", "building_name", "resource_name", "quality", "unit_price", "units", "revenue", "cogs", "gross_profit"],
      header: {ts: "Time", building_name: "Store", resource_name: "Product", quality: "Q", unit_price: "Price", units: "Units", revenue: "Revenue", cogs: "Cost of goods", gross_profit: "Gross profit"},
      format: {ts: shortDate, resource_name: productCell, unit_price: usd, units: (v) => d3.format(",.2f")(v), revenue: usd, cogs: usd, gross_profit: usd},
      sort: "ts", reverse: true, rows: 12})}</div>`);
```

## By product & quality

```js
dataTable(byQ, {filename: "store-sales-by-quality",
  columns: ["product", "quality", "units", "price", "unit_cost", "profit_per_unit", "revenue", "profit", "margin"],
  header: {product: "Product", quality: "Q", units: "Units", price: "Avg price", unit_cost: "Avg unit cost", profit_per_unit: "Profit / unit", revenue: "Revenue", profit: "Gross profit", margin: "Margin"},
  format: {product: (v, i, data) => productCell(v, i, data), units: num, price: usd, unit_cost: usd, profit_per_unit: usd, revenue: usd, profit: usd, margin: pct0},
  sort: "profit", reverse: true
})
```

## Store prices vs the exchange

What your stores earned per unit next to what the same product and quality sold for on the exchange that day (VWAP, public prices from simcotools.com). A positive difference is the extra the stores made over selling on the exchange (store wages not included).

```js
const vs = vsMarket(applyFilters(allVs, f));
const extra = d3.sum(vs, (d) => d.vs_market);
display(html`<p>In the chosen range the stores earned <b>${usd(Math.abs(extra))} ${extra >= 0 ? "more" : "less"}</b> than selling the same units at the exchange average.</p>`);
display(dataTable(vs, {filename: "store-vs-exchange",
  columns: ["resource_name", "quality", "units", "your_price", "market_price", "diff", "vs_market"],
  header: {...VS_HEADER, your_price: "Store price", vs_market: "Extra vs exchange"},
  format: {resource_name: productCell, units: num, your_price: usd, market_price: usd, diff: (v) => (v > 0 ? "+" : "") + pct0(v), vs_market: usd},
  sort: "vs_market", reverse: true}));
```
