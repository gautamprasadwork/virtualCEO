---
title: Trading
---

```js
import {rows, usd, usdShort, pct0, num, dateRange, inRange} from "./components/util.js";
const allContracts = rows(await FileAttachment("data/contracts.parquet").parquet());
const allLots = rows(await FileAttachment("data/trade_lots.parquet").parquet());
```

# Trading desk

Player-to-player contracts: **buy** = goods received, **sell** = goods delivered. Prices are what was actually signed, not chat quotes.

```js
const range = view(dateRange(allContracts.map((d) => d.report_date)));
```

```js
const c = allContracts.filter((d) => inRange(d.report_date, range));
const lots = allLots.filter((d) => inRange(d.sold_date, range));
const sells = c.filter((d) => d.side === "sell"), buys = c.filter((d) => d.side === "buy");
const profit = d3.sum(sells, (d) => d.game_profit);
const sold = d3.sum(sells, (d) => d.contract_value);
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Sold via contracts</h2><span class="big">${usdShort(sold)}</span><br>${num(sells.length)} contracts</div>
  <div class="card"><h2>Bought via contracts</h2><span class="big">${usdShort(d3.sum(buys, (d) => d.contract_value))}</span><br>${num(buys.length)} contracts</div>
  <div class="card"><h2>Profit booked on sales</h2><span class="big">${usdShort(profit)}</span><br>margin on cost ${pct0(profit / (sold - profit))}</div>
  <div class="card"><h2>Avg hours stock held</h2><span class="big">${num(d3.mean(lots, (d) => d.hours_held))} h</span><br>FIFO-matched lots</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Profit by item (sell contracts)", width, height: 300, marginLeft: 130, x: {grid: true, tickFormat: "$.2s"},
    marks: [Plot.barX(sells, Plot.groupY({x: "sum"}, {y: (d) => `${d.resource_name} Q${d.quality}`, x: "game_profit", sort: {y: "-x"}, tip: true}))]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Margin on cost vs. deal size", width, height: 300, x: {type: "log", label: "contract value", tickFormat: "$.1s"},
    y: {label: "margin on cost", tickFormat: ".0%", grid: true}, color: {legend: true},
    marks: [Plot.dot(sells, {x: "contract_value", y: "margin_on_cost", fill: "sector", r: 5, tip: true,
            channels: {partner: "partner_name", item: "resource_name"}})]
  }))}</div>
</div>

## Realised margin per matched lot (FIFO)

Each purchase is matched to the sales that used it up (contracts, exchange and retail), so you can see what each buy actually earned and how long it sat in the warehouse.

```js
Inputs.table(lots, {
  columns: ["resource_name", "quality", "bought_at", "sold_at", "matched_qty", "buy_price", "sell_price", "realised_margin", "hours_held"],
  header: {resource_name: "Item", quality: "Q", bought_at: "Bought", sold_at: "Sold", matched_qty: "Units", buy_price: "Buy", sell_price: "Sell", realised_margin: "Margin", hours_held: "Hours held"},
  format: {buy_price: usd, sell_price: usd, realised_margin: usd, matched_qty: num, hours_held: num},
  sort: "realised_margin", reverse: true
})
```

## All contracts

```js
const search = view(Inputs.search(c, {placeholder: "Filter by partner, item…"}));
```

```js
Inputs.table(search, {
  columns: ["ts", "side", "partner_name", "resource_name", "quality", "quantity", "unit_price", "contract_value", "game_profit"],
  header: {ts: "Time (UTC)", side: "Side", partner_name: "Partner", resource_name: "Item", quality: "Q", quantity: "Units", unit_price: "Unit price", contract_value: "Value", game_profit: "Profit"},
  format: {unit_price: usd, contract_value: usd, game_profit: usd, quantity: num},
  sort: "ts", reverse: true
})
```
