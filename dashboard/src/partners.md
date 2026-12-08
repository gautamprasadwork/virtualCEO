---
title: Partners
---

```js
import {rows, usd, usdShort, pct0, num, dateRange, inRange} from "./components/util.js";
const allContracts = rows(await FileAttachment("data/contracts.parquet").parquet());
const prices = rows(await FileAttachment("data/supplier_prices.parquet").parquet());
```

# Partners

Who you trade with, how concentrated that is, and who has been cheapest to buy from.

```js
const range = view(dateRange(allContracts.map((d) => d.report_date)));
```

```js
const c = allContracts.filter((d) => inRange(d.report_date, range));
const byPartner = d3.rollups(c, (v) => ({
  partner: v[0].partner_name,
  bought: d3.sum(v, (d) => d.side === "buy" ? d.contract_value : 0),
  sold: d3.sum(v, (d) => d.side === "sell" ? d.contract_value : 0),
  profit: d3.sum(v, (d) => d.game_profit ?? 0),
  contracts: v.length,
  items: new Set(v.map((d) => d.resource_name)).size,
  last: d3.max(v, (d) => d.ts)
}), (d) => d.partner_name).map(([, o]) => ({...o, volume: o.bought + o.sold,
  role: o.bought && o.sold ? "supplier & customer" : o.bought ? "supplier" : "customer"}))
  .sort((a, b) => b.volume - a.volume);
const total = d3.sum(byPartner, (d) => d.volume);
let run = 0;
const pareto = byPartner.map((d, i) => ({...d, rank: i + 1, share: d.volume / total, cum: (run += d.volume) / total}));
const top3 = d3.sum(pareto.slice(0, 3), (d) => d.share);
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Active partners</h2><span class="big">${num(pareto.length)}</span></div>
  <div class="card"><h2>Top-3 share of volume</h2><span class="big">${pct0(top3)}</span><br>${top3 > 0.5 ? "⚠ concentrated" : "diversified"}</div>
  <div class="card"><h2>Both supplier & customer</h2><span class="big">${num(pareto.filter((d) => d.role === "supplier & customer").length)}</span><br>possible resellers</div>
  <div class="card"><h2>Largest partner</h2><span class="big">${pareto[0]?.partner ?? "–"}</span><br>${pct0(pareto[0]?.share)} of volume</div>
</div>

<div class="card">${resize((width) => Plot.plot({
  title: "Pareto: volume by partner (bars) and cumulative share (line)", width, height: 320,
  x: {label: null, tickRotate: -35, domain: pareto.slice(0, 25).map((d) => d.partner)},
  y: {grid: true, tickFormat: "$.2s"}, marginBottom: 90, color: {legend: true},
  marks: [
    Plot.barY(pareto.slice(0, 25), {x: "partner", y: "volume", fill: "role", tip: true}),
    Plot.lineY(pareto.slice(0, 25), {x: "partner", y: (d) => d.cum * d3.max(pareto, (p) => p.volume), stroke: "black"}),
    Plot.dot(pareto.slice(0, 25), {x: "partner", y: (d) => d.cum * d3.max(pareto, (p) => p.volume), fill: "black", r: 2,
      title: (d) => `cumulative ${(d.cum * 100).toFixed(0)}%`})
  ]
}))}</div>

```js
Inputs.table(pareto, {
  columns: ["rank", "partner", "role", "contracts", "items", "bought", "sold", "profit", "share", "last"],
  header: {rank: "#", partner: "Partner", role: "Role", contracts: "Contracts", items: "Items", bought: "Bought from", sold: "Sold to", profit: "Profit", share: "Share", last: "Last trade"},
  format: {bought: usd, sold: usd, profit: usd, share: pct0}
})
```

## Cheapest suppliers (what you actually paid)

```js
const item = view(Inputs.select(["All", ...new Set(prices.map((d) => d.resource_name))], {label: "Item"}));
```

```js
Inputs.table(prices.filter((d) => item === "All" || d.resource_name === item), {
  columns: ["resource_name", "quality", "price_rank", "partner_name", "deals", "units", "avg_unit_price", "best_unit_price", "last_bought"],
  header: {resource_name: "Item", quality: "Q", price_rank: "Rank", partner_name: "Supplier", deals: "Deals", units: "Units", avg_unit_price: "Avg price", best_unit_price: "Best price", last_bought: "Last bought"},
  format: {avg_unit_price: usd, best_unit_price: usd, units: num},
  sort: "price_rank"
})
```
