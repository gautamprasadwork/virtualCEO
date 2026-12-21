---
title: Capital & costs
---

```js
import {rows, usd, usdShort, pct0, num, day, dateAxis, moneyAxis, MONEY_MARGIN, productBars, productCell, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters, iso, byGrain, lastByGrain, perGrain, grainTip} from "./components/filters.js";
const kpiAll = rows(await FileAttachment("data/kpi_daily.parquet").parquet()).filter((d) => d.cash != null);
const inv = rows(await FileAttachment("data/inventory.parquet").parquet());
const ledger = rows(await FileAttachment("data/ledger_daily.parquet").parquet());
const execs = rows(await FileAttachment("data/executives.parquet").parquet());
const txAll = rows(await FileAttachment("data/transactions.parquet").parquet());
const bondsAll = rows(await FileAttachment("data/bonds.parquet").parquet());
const expAll = rows(await FileAttachment("data/expenses.parquet").parquet());
```

```js
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Capital & costs

Where the money sits (cash, receivables, stock), how much stock has lost in value, and what the overheads cost. The product filter applies to the stock chart and table. **Click a cost bar** to see the payments behind it.

```js
const f = view(filterBar({days: kpiAll.map((d) => d.report_day), products: inv.map((d) => d.resource_name)}));
```

```js
f, setPick(null);
```

```js
const k = applyFilters(kpiAll, {from: f.from, to: f.to});
const last = k.at(-1) ?? {};
const snapDates = [...new Set(inv.map((d) => d.snapshot_date))].filter((d) => d <= iso(f.to)).sort();
const invLast = applyFilters(inv.filter((d) => d.snapshot_date === snapDates.at(-1)), f, {day: null});
const costs = applyFilters(ledger, {from: f.from, to: f.to}).filter((d) =>
  ["executive salaries", "executive training", "executive poaching", "interest", "fees", "taxes"].includes(d.category));
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Cash</h2><span class="big">${usdShort(last.cash)}</span></div>
  <div class="card"><h2>Receivables</h2><span class="big">${usdShort(last.accounts_receivable)}</span><br>contracts sent, not yet paid</div>
  <div class="card"><h2>Stock at cost</h2><span class="big">${usdShort(last.inventory_at_cost)}</span></div>
  <div class="card"><h2>Stock written down</h2><span class="big">${pct0(last.valuation_allowance_pct)}</span><br>unrealised loss vs. cost</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: `Cash vs. receivables vs. stock (end of each ${f.grain})`, width, height: 280, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, domain: ["Cash", "Receivables", "Stock at cost"], range: ["#2f855a", "#2b6cb0", "#c05621"]},
    marks: [Plot.lineY(lastByGrain(k, f.grain).flatMap((d) => [
      {day: d.day, kind: "Cash", v: d.cash},
      {day: d.day, kind: "Receivables", v: d.accounts_receivable},
      {day: d.day, kind: "Stock at cost", v: d.inventory_at_cost}]),
      {x: "day", y: "v", stroke: "kind", marker: true, tip: true})]
  }))}</div>
  <div class="card">${resize((width) => productBars(
    d3.rollups(invLast, (v) => ({label: `${v[0].resource_name} Q${v[0].quality}`, product: v[0].resource_name, sector: v[0].sector,
      value: d3.sum(v, (d) => d.cost_value)}), (d) => `${d.resource_name} Q${d.quality}`).map(([, o]) => o),
    {width, title: `Stock on hand at cost (${snapDates.at(-1) ?? "–"})`}))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Overhead costs ${perGrain(f.grain)}`, subtitle: "click a bar for the payments", width, height: 260, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, scheme: "set2"},
    marks: [Plot.rectY(byGrain(costs, f.grain, (d) => -d.amount, (d) => d.category, (d) => ({category: d.category})), {x: "day", interval: f.grain, y: "v", fill: "category", inset: 1, tip: true, title: (d) => grainTip(d, d.category, usd(d.v))}), Plot.ruleY([0])]
  }), setPick))}</div>
  <div class="card">

**Executive team (latest snapshot)**

${dataTable(execs.filter((d) => d.snapshot_date === d3.max(execs, (e) => e.snapshot_date)), {
  columns: ["role", "executive_name", "daily_salary", "skill_coo", "skill_cfo", "skill_cmo", "skill_cto"],
  header: {role: "Role", executive_name: "Name", daily_salary: "$/day", skill_coo: "COO", skill_cfo: "CFO", skill_cmo: "CMO", skill_cto: "CTO"},
  format: {daily_salary: usdShort}, layout: "auto", filename: "executives"
})}

  </div>
</div>

```js
const drill = pick == null ? [] : txAll.filter((d) => d.report_day >= pick.report_day && d.report_day <= (pick.report_day_to ?? pick.report_day) && d.category === pick.category);
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar in "Overhead costs per day" to list the payments here.</p>`
  : html`<div class="card">${drillHeader(`${pick.category} · ${pick.report_day} · ${num(drill.length)} payments · ${usd(d3.sum(drill, (d) => d.amount))}`, () => setPick(null))}
    ${dataTable(drill, {filename: `costs-${pick.category}-${pick.report_day}`,
      columns: ["ts", "category", "partner_name", "amount", "description"],
      header: {ts: "Time", category: "Type", partner_name: "Paid to / from", amount: "Amount", description: "Description"},
      format: {ts: shortDate, amount: usd}, sort: "amount", rows: 12})}</div>`);
```

## Stock on hand (latest snapshot in range)

Each product at what it cost you and at the exchange's last closing price for the same quality (public prices from simcotools.com). "Market − cost" is what you would gain (or lose) by selling everything at that price, before the exchange fee. Products with no exchange trades show no market price.

```js
const mv = invLast.filter((d) => d.market_value != null);
display(html`<div class="grid grid-cols-3">
  <div class="card"><h2>Stock at cost</h2><span class="big">${usdShort(d3.sum(invLast, (d) => d.cost_value))}</span><br>${num(invLast.length)} product/quality lines</div>
  <div class="card"><h2>Stock at market price</h2><span class="big">${usdShort(d3.sum(mv, (d) => d.market_value))}</span><br>for the ${num(mv.length)} lines the exchange prices</div>
  <div class="card"><h2>Market − cost</h2><span class="big">${usdShort(d3.sum(mv, (d) => d.market_value - d.cost_value))}</span><br>${pct0(d3.sum(mv, (d) => d.market_value) / d3.sum(mv, (d) => d.cost_value) - 1)} on those lines</div>
</div>`);
```

```js
dataTable(invLast.map((d) => ({...d, gain: d.market_value == null ? null : d.market_value - d.cost_value})), {filename: "stock-on-hand",
  columns: ["snapshot_date", "resource_name", "quality", "quantity", "unit_cost", "cost_value", "market_price", "market_value", "gain"],
  header: {snapshot_date: "Snapshot", resource_name: "Product", quality: "Q", quantity: "Units", unit_cost: "Cost / unit", cost_value: "Value at cost",
           market_price: "Market price", market_value: "Value at market", gain: "Market − cost"},
  format: {resource_name: productCell, quantity: num, unit_cost: usd, cost_value: usd, market_price: usd, market_value: usd, gain: usd},
  sort: "cost_value", reverse: true
})
```

## Bonds and interest

Money borrowed by selling bonds, and the interest paid on it in the chosen dates (0.5% of the bond value per day).

```js
const paid = d3.rollup(applyFilters(bondsAll.filter((d) => d.kind === "interest"), {from: f.from, to: f.to}), (v) => ({paid: d3.sum(v, (d) => d.amount), payments: v.length}), (d) => d.holder_name);
const bondTable = d3.rollups(bondsAll.filter((d) => d.kind === "sale"), (v) => ({holder_name: v[0].holder_name, first_sold: d3.min(v, (d) => d.report_day),
  borrowed: d3.sum(v, (d) => d.amount), bonds: d3.sum(v, (d) => d.bonds_count)}), (d) => d.holder_name)
  .map(([h, o]) => ({...o, interest_paid: paid.get(h)?.paid ?? 0, payments: paid.get(h)?.payments ?? 0}))
  .map((o) => ({...o, interest_pct: o.interest_paid / o.borrowed}));
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Borrowed (all time)</h2><span class="big">${usdShort(d3.sum(bondTable, (d) => d.borrowed))}</span><br>${bondTable.length} bond holders</div>
  <div class="card"><h2>Interest paid (range)</h2><span class="big">${usdShort(d3.sum(bondTable, (d) => d.interest_paid))}</span><br>${num(d3.sum(bondTable, (d) => d.payments))} payments</div>
</div>

```js
dataTable(bondTable, {filename: "bonds",
  columns: ["holder_name", "first_sold", "bonds", "borrowed", "interest_paid", "payments", "interest_pct"],
  header: {holder_name: "Bond holder", first_sold: "Borrowed on", bonds: "Bonds", borrowed: "Borrowed", interest_paid: "Interest paid", payments: "Payments", interest_pct: "Interest as % of loan"},
  format: {first_sold: shortDate, borrowed: usd, interest_paid: usd, interest_pct: pct0}, sort: "borrowed", reverse: true
})
```

## Other money in and out, by type

Salaries, fees, accounting overhead, game rewards and events in the chosen dates (trades, production and bonds are on their own pages).

```js
const expRange = applyFilters(expAll, {from: f.from, to: f.to});
dataTable(d3.rollups(expRange, (v) => ({type: v[0].type, direction: v[0].direction, payments: v.length, amount: d3.sum(v, (d) => d.amount)}), (d) => d.type + d.direction).map(([, o]) => o),
  {filename: "expenses-by-type", columns: ["type", "direction", "payments", "amount"],
   header: {type: "Type", direction: "In / out", payments: "Payments", amount: "Amount"}, format: {amount: usd}, sort: "amount", reverse: true})
```
