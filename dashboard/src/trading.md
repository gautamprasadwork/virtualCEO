---
title: Trading
---

```js
import {rows, usd, usdShort, pct0, num, day, dateAxis, moneyAxis, MONEY_MARGIN, productCell, productBars, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters, filterLabel, byGrain, perGrain, grainTip} from "./components/filters.js";
import {SECTOR_COLOR} from "./components/icons.js";
import {vsMarket, VS_HEADER} from "./components/market.js";
const allContracts = rows(await FileAttachment("data/contracts.parquet").parquet());
const allLots = rows(await FileAttachment("data/trade_lots.parquet").parquet());
const allExchange = rows(await FileAttachment("data/exchange.parquet").parquet());
const allVs = rows(await FileAttachment("data/vs_market.parquet").parquet()).filter((d) => d.channel !== "store");
```

```js
// The bar or dot the reader clicked (null = nothing selected).
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Trading desk

Player-to-player contracts (**buy** = goods received, **sell** = goods delivered) and trades on the public exchange, for every product. Prices are what was actually signed. **Click a bar or a dot** to see the deals behind it.

```js
const f = view(filterBar({
  days: allContracts.map((d) => d.report_day).concat(allExchange.map((d) => d.report_day)),
  products: allContracts.map((d) => d.resource_name).concat(allExchange.map((d) => d.resource_name)),
  qualities: allContracts.map((d) => d.quality), partners: true}));
```

```js
f, setPick(null); // a new filter clears the old selection
```

```js
const c = applyFilters(allContracts, f);
const ex = applyFilters(allExchange, f);
const lots = applyFilters(allLots, f, {day: "sold_date", partner: null});
const sells = c.filter((d) => d.side === "sell"), buys = c.filter((d) => d.side === "buy");
const profit = d3.sum(sells, (d) => d.game_profit);
const sold = d3.sum(sells, (d) => d.contract_value);
const byItem = d3.rollups(sells, (v) => ({
  label: `${v[0].resource_name} Q${v[0].quality}`, product: v[0].resource_name, sector: v[0].sector, quality: v[0].quality,
  value: d3.sum(v, (d) => d.game_profit)
}), (d) => `${d.resource_name} Q${d.quality}`).map(([, o]) => o);
const lotByItem = d3.rollups(lots, (v) => ({
  label: v[0].resource_name, product: v[0].resource_name, sector: v[0].sector, lots: true,
  value: d3.sum(v, (d) => d.realised_profit)
}), (d) => d.resource_name).map(([, o]) => o);
const flow = byGrain(c, f.grain, (d) => d.contract_value * (d.side === "buy" ? -1 : 1), (d) => d.side, (d) => ({side: d.side}))
  .map((o) => ({...o, value: o.v}));
```


<div class="grid grid-cols-4">
  <div class="card"><h2>Sold via contracts</h2><span class="big">${usdShort(sold)}</span><br>${num(sells.length)} contracts</div>
  <div class="card"><h2>Bought via contracts</h2><span class="big">${usdShort(d3.sum(buys, (d) => d.contract_value))}</span><br>${num(buys.length)} contracts</div>
  <div class="card"><h2>Profit booked on sales</h2><span class="big">${usdShort(profit)}</span><br>margin on cost ${pct0(profit / (sold - profit))}</div>
  <div class="card"><h2>Exchange trades</h2><span class="big">${num(ex.length)}</span><br>${usdShort(d3.sum(ex, (d) => Math.abs(d.trade_value)))} traded</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(productBars(byItem, {width, title: "Profit on sell contracts, by product & quality"}), setPick))}</div>
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Contracts ${perGrain(f.grain)}: sold (up) and bought (down)`, subtitle: filterLabel(f), width, height: 300, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, domain: ["sell", "buy"], range: ["#2f855a", "#2b6cb0"]},
    marks: [Plot.rectY(flow, {x: "day", interval: f.grain, y: "value", fill: "side", inset: 1, tip: true, title: (d) => grainTip(d, d.side === "sell" ? "Sold" : "Bought", usd(Math.abs(d.v)))}), Plot.ruleY([0])]
  }), setPick))}</div>
</div>

<div class="card">${resize((width) => pickable(Plot.plot({
  title: "Margin on cost vs. deal size (each dot = one sell contract)", width, height: 300, marginLeft: 56,
  x: {type: "log", label: "contract value →", tickFormat: (v) => usdShort(v), ticks: Math.max(3, Math.floor(width / 110))},
  y: {label: null, tickFormat: ".0%", grid: true, ticks: 5},
  marks: [Plot.dot(sells.filter((d) => d.contract_value > 0), {x: "contract_value", y: "margin_on_cost", fill: (d) => SECTOR_COLOR[d.sector] ?? "#4a5568",
            r: 4, fillOpacity: 0.75, tip: true, channels: {partner: "partner_name", item: "resource_name", quality: "quality"}}),
          Plot.ruleY([0])]
}), setPick))}</div>

```js
// What was clicked: a product bar, a day bar, or a single contract dot.
const drill = pick == null ? [] :
  pick.transaction_id != null ? c.filter((d) => d.transaction_id === pick.transaction_id) :
  pick.side ? c.filter((d) => d.report_day >= pick.report_day && d.report_day <= (pick.report_day_to ?? pick.report_day) && d.side === pick.side) :
  c.filter((d) => d.side === "sell" && d.resource_name === pick.product && d.quality === pick.quality);
const title = pick == null ? "" :
  pick.transaction_id != null ? `Contract with ${pick.partner_name}` :
  pick.side ? `${pick.side === "sell" ? "Sold" : "Bought"} on ${pick.report_day}` : `Sell contracts · ${pick.label}`;
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar or a dot above to list the contracts here.</p>`
  : html`<div class="card">${drillHeader(`${title} · ${num(drill.length)} contracts · value ${usd(d3.sum(drill, (d) => d.contract_value))}`, () => setPick(null))}
    ${dataTable(drill, {filename: "contracts-selection",
      columns: ["ts", "side", "partner_name", "resource_name", "quality", "quantity", "unit_price", "contract_value", "game_profit", "margin_on_cost"],
      header: {ts: "Time", side: "Side", partner_name: "Partner", resource_name: "Product", quality: "Q", quantity: "Units", unit_price: "Unit price", contract_value: "Value", game_profit: "Profit", margin_on_cost: "Margin"},
      format: {ts: shortDate, resource_name: productCell, unit_price: usd, contract_value: usd, game_profit: usd, quantity: num, margin_on_cost: pct0},
      sort: "contract_value", reverse: true, rows: 12})}</div>`);
```

## Realised profit per matched lot (FIFO)

Each purchase is matched to the sales that used it up (contracts, exchange and stores), so you can see what each buy actually earned and how long it sat in the warehouse. Store lots are shown before store wages.

<div class="card">${resize((width) => productBars(lotByItem, {width, title: "Realised profit on matched lots, by product"}))}</div>

```js
dataTable(lots, {filename: "matched-lots",
  columns: ["resource_name", "quality", "bought_at", "sold_at", "matched_qty", "buy_price", "sell_price", "realised_profit", "hours_held"],
  header: {resource_name: "Product", quality: "Q", bought_at: "Bought", sold_at: "Sold", matched_qty: "Units", buy_price: "Buy", sell_price: "Sell", realised_profit: "Profit", hours_held: "Hours held"},
  format: {resource_name: productCell, bought_at: shortDate, sold_at: shortDate, buy_price: usd, sell_price: usd, realised_profit: usd, matched_qty: num, hours_held: num},
  sort: "realised_profit", reverse: true
})
```

## Your prices vs the exchange

Each contract and exchange trade next to the exchange's average price (VWAP) for the same product and quality that day (public prices from simcotools.com). **Sells above** and **buys below** the exchange average are better. Exchange buys are left out because the game does not record their quality.

```js
const vs = vsMarket(applyFilters(allVs, f));
const better = d3.sum(vs, (d) => d.vs_market);
display(html`<p>In the chosen range your contracts and trades came out <b>${usd(Math.abs(better))} ${better >= 0 ? "better" : "worse"}</b> than trading everything at the exchange average.</p>`);
display(dataTable(vs, {filename: "prices-vs-exchange",
  columns: ["resource_name", "quality", "channel", "side", "trades", "units", "your_price", "market_price", "diff", "vs_market"], header: VS_HEADER,
  format: {resource_name: productCell, units: num, trades: num, your_price: usd, market_price: usd, diff: (v) => (v > 0 ? "+" : "") + pct0(v), vs_market: usd},
  sort: "vs_market", reverse: true, rows: 12}));
```

## All contracts

```js
const search = view(Inputs.search(c, {placeholder: "Search partner, product…"}));
```

```js
dataTable(search, {filename: "contracts",
  columns: ["ts", "side", "partner_name", "resource_name", "quality", "quantity", "unit_price", "contract_value", "game_profit"],
  header: {ts: "Time", side: "Side", partner_name: "Partner", resource_name: "Product", quality: "Q", quantity: "Units", unit_price: "Unit price", contract_value: "Value", game_profit: "Profit"},
  format: {ts: shortDate, resource_name: productCell, unit_price: usd, contract_value: usd, game_profit: usd, quantity: num},
  sort: "ts", reverse: true
})
```

## Exchange trades

```js
dataTable(ex, {filename: "exchange-trades",
  columns: ["ts", "side", "resource_name", "quality", "quantity", "unit_price", "trade_value", "game_profit"],
  header: {ts: "Time", side: "Side", resource_name: "Product", quality: "Q", quantity: "Units", unit_price: "Unit price", trade_value: "Value", game_profit: "Profit"},
  format: {ts: shortDate, resource_name: productCell, unit_price: usd, trade_value: usd, game_profit: usd, quantity: num},
  sort: "ts", reverse: true
})
```
