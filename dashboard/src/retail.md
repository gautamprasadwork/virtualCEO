---
title: Retail
---

```js
import {rows, usd, usdShort, pct0, num, dateRange, inRange} from "./components/util.js";
const all = rows(await FileAttachment("data/retail.parquet").parquet());
```

# Retail

Sales from your own stores. Units are estimated as revenue ÷ price (the game does not export units); margin = revenue − cost of goods sold.

```js
const range = view(dateRange(all.map((d) => d.report_date)));
```

```js
const r = all.filter((d) => inRange(d.report_date, range));
const byQ = d3.rollups(r, (v) => ({
  item: v[0].resource_name, quality: v[0].quality,
  units: d3.sum(v, (d) => d.units), revenue: d3.sum(v, (d) => d.revenue),
  cogs: d3.sum(v, (d) => d.cogs), profit: d3.sum(v, (d) => d.gross_profit)
}), (d) => `${d.resource_name} Q${d.quality}`).map(([key, o]) => ({key, ...o, margin: o.profit / o.revenue,
  price: o.revenue / o.units, unit_cost: o.cogs / o.units, profit_per_unit: o.profit / o.units}));
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Retail revenue</h2><span class="big">${usdShort(d3.sum(r, (d) => d.revenue))}</span></div>
  <div class="card"><h2>Gross profit</h2><span class="big">${usdShort(d3.sum(r, (d) => d.gross_profit))}</span></div>
  <div class="card"><h2>Margin</h2><span class="big">${pct0(d3.sum(r, (d) => d.gross_profit) / d3.sum(r, (d) => d.revenue))}</span></div>
  <div class="card"><h2>Units sold (est.)</h2><span class="big">${num(d3.sum(r, (d) => d.units))}</span></div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Profit per unit by quality", width, height: 280, x: {label: null}, y: {grid: true, tickFormat: "$.2s"},
    marks: [Plot.barY(byQ, {x: "key", y: "profit_per_unit", fill: "steelblue", sort: {x: "x"}, tip: true}), Plot.ruleY([0])]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Daily retail profit by quality", width, height: 280, y: {grid: true, tickFormat: "$.2s"}, color: {legend: true, type: "categorical"},
    marks: [Plot.barY(r, {x: "report_date", y: "gross_profit", fill: (d) => `Q${d.quality}`, tip: true})]
  }))}</div>
</div>

```js
Inputs.table(byQ, {
  columns: ["key", "units", "price", "unit_cost", "profit_per_unit", "revenue", "profit", "margin"],
  header: {key: "Item & quality", units: "Units", price: "Avg price", unit_cost: "Avg unit cost", profit_per_unit: "Profit / unit", revenue: "Revenue", profit: "Gross profit", margin: "Margin"},
  format: {units: num, price: usd, unit_cost: usd, profit_per_unit: usd, revenue: usd, profit: usd, margin: pct0},
  sort: "profit", reverse: true
})
```
