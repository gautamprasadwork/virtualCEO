---
title: Partners
---

```js
import {rows, usd, usdShort, pct0, num, productCell, MONEY_MARGIN, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters} from "./components/filters.js";
const allContracts = contractsOf(rows(await FileAttachment("data/trades.parquet").parquet()));
import {contractsOf} from "./components/trades.js";
const prices = rows(await FileAttachment("data/supplier_prices.parquet").parquet());
```

```js
// The bar or dot the reader clicked (null = nothing selected).
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Partners

Who you trade with, how concentrated that is, and who has been cheapest to buy from, for every product. **Click a partner's bar** to see every deal with them.

```js
const f = view(filterBar({days: allContracts.map((d) => d.report_day), products: allContracts.map((d) => d.resource_name), qualities: allContracts.map((d) => d.quality), partners: true}));
```

```js
f, setPick(null); // a new filter clears the old selection
```

```js
const c = applyFilters(allContracts, f);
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

<div class="card">${resize((width) => pickable((() => {
  const top = pareto.slice(0, Math.min(25, Math.max(8, Math.floor(width / 40))));
  const max = d3.max(top, (d) => d.volume);
  const short = (n) => n.length > 16 ? n.slice(0, 15) + "…" : n;
  return Plot.plot({
    title: "Pareto: volume by partner (bars) and cumulative share (line, right axis)", width, height: 340,
    marginLeft: MONEY_MARGIN, marginRight: 44, marginBottom: 100,
    x: {label: null, domain: top.map((d) => d.partner), tickFormat: short, tickRotate: -40},
    y: {grid: true, label: null, tickFormat: (v) => usdShort(v), ticks: 5},
    color: {legend: true, domain: ["supplier", "customer", "supplier & customer"], range: ["#2b6cb0", "#2f855a", "#c05621"]},
    marks: [
      Plot.barY(top, {x: "partner", y: "volume", fill: "role", tip: true}),
      Plot.axisY({anchor: "left", tickFormat: (v) => usdShort(v), ticks: 5, label: null}),
      Plot.gridY({ticks: 5}),
      Plot.axisY(d3.ticks(0, 1, 5), {anchor: "right", label: null, y: (t) => t * max, tickFormat: (t) => `${Math.round(t * 100)}%`}),
      Plot.lineY(top, {x: "partner", y: (d) => d.cum * max, stroke: "black", strokeWidth: 1.5}),
      Plot.dot(top, {x: "partner", y: (d) => d.cum * max, fill: "black", r: 2.5, title: (d) => `cumulative ${(d.cum * 100).toFixed(0)}%`})
    ]
  });
})(), setPick))}</div>


```js
const drill = pick == null ? [] : c.filter((d) => d.partner_name === pick.partner);
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a partner's bar above to list every deal with them.</p>`
  : html`<div class="card">${drillHeader(`${pick.partner} · ${pick.role} · ${num(drill.length)} contracts · volume ${usd(pick.volume)}`, () => setPick(null))}
    ${dataTable(drill, {filename: `partner-${pick.partner}`,
      columns: ["ts", "side", "resource_name", "quality", "quantity", "unit_price", "contract_value", "game_profit"],
      header: {ts: "Time", side: "Side", resource_name: "Product", quality: "Q", quantity: "Units", unit_price: "Unit price", contract_value: "Value", game_profit: "Profit"},
      format: {ts: shortDate, resource_name: productCell, unit_price: usd, contract_value: usd, game_profit: usd, quantity: num},
      sort: "ts", reverse: true, rows: 12})}</div>`);
```

## All partners

```js
dataTable(pareto, {filename: "partners",
  columns: ["rank", "partner", "role", "contracts", "items", "bought", "sold", "profit", "share", "last"],
  header: {rank: "#", partner: "Partner", role: "Role", contracts: "Contracts", items: "Items", bought: "Bought from", sold: "Sold to", profit: "Profit", share: "Share", last: "Last trade"},
  format: {bought: usd, sold: usd, profit: usd, share: pct0, last: shortDate}
})
```

## Cheapest suppliers (what you actually paid)

Prices actually paid per supplier, for the product, quality and partner chosen in the filter bar (all dates).

```js
dataTable(applyFilters(prices, f, {day: null}), {filename: "supplier-prices",
  columns: ["resource_name", "quality", "price_rank", "partner_name", "deals", "units", "avg_unit_price", "best_unit_price", "last_bought"],
  header: {resource_name: "Product", quality: "Q", price_rank: "Rank", partner_name: "Supplier", deals: "Deals", units: "Units", avg_unit_price: "Avg price", best_unit_price: "Best price", last_bought: "Last bought"},
  format: {resource_name: productCell, last_bought: shortDate, avg_unit_price: usd, best_unit_price: usd, units: num},
  sort: "price_rank"
})
```
