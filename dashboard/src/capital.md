---
title: Capital & costs
---

```js
import {rows, usd, usdShort, pct0, num, day, dateAxis, moneyAxis, MONEY_MARGIN, productBars, productCell, shortDate, dataTable, pickable, drillHeader} from "./components/util.js";
import {filterBar, applyFilters, iso} from "./components/filters.js";
const kpiAll = rows(await FileAttachment("data/kpi_daily.parquet").parquet()).filter((d) => d.cash != null);
const inv = rows(await FileAttachment("data/inventory.parquet").parquet());
const ledger = rows(await FileAttachment("data/ledger_daily.parquet").parquet());
const execs = rows(await FileAttachment("data/executives.parquet").parquet());
const txAll = rows(await FileAttachment("data/transactions.parquet").parquet());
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
    title: "Cash vs. receivables vs. stock", width, height: 280, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, domain: ["Cash", "Receivables", "Stock at cost"], range: ["#2f855a", "#2b6cb0", "#c05621"]},
    marks: [Plot.lineY(k.flatMap((d) => [
      {day: day(d.report_day), kind: "Cash", v: d.cash},
      {day: day(d.report_day), kind: "Receivables", v: d.accounts_receivable},
      {day: day(d.report_day), kind: "Stock at cost", v: d.inventory_at_cost}]),
      {x: "day", y: "v", stroke: "kind", marker: true, tip: true})]
  }))}</div>
  <div class="card">${resize((width) => productBars(
    d3.rollups(invLast, (v) => ({label: `${v[0].resource_name} Q${v[0].quality}`, product: v[0].resource_name, sector: v[0].sector,
      value: d3.sum(v, (d) => d.cost_value)}), (d) => `${d.resource_name} Q${d.quality}`).map(([, o]) => o),
    {width, title: `Stock on hand at cost (${snapDates.at(-1) ?? "–"})`}))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: "Overhead costs per day", subtitle: "click a bar for the payments", width, height: 260, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, scheme: "set2"},
    marks: [Plot.rectY(costs, {x: (d) => day(d.report_day), interval: "day", y: (d) => -d.amount, fill: "category", inset: 1, tip: true}), Plot.ruleY([0])]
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
const drill = pick == null ? [] : txAll.filter((d) => d.report_day === pick.report_day && d.category === pick.category);
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar in "Overhead costs per day" to list the payments here.</p>`
  : html`<div class="card">${drillHeader(`${pick.category} · ${pick.report_day} · ${num(drill.length)} payments · ${usd(d3.sum(drill, (d) => d.amount))}`, () => setPick(null))}
    ${dataTable(drill, {filename: `costs-${pick.category}-${pick.report_day}`,
      columns: ["ts", "category", "partner_name", "amount", "description"],
      header: {ts: "Time", category: "Type", partner_name: "Paid to / from", amount: "Amount", description: "Description"},
      format: {ts: shortDate, amount: usd}, sort: "amount", rows: 12})}</div>`);
```

## Stock on hand (latest snapshot in range)

```js
dataTable(invLast, {filename: "stock-on-hand",
  columns: ["snapshot_date", "resource_name", "quality", "quantity", "unit_cost", "cost_value"],
  header: {snapshot_date: "Snapshot", resource_name: "Product", quality: "Q", quantity: "Units", unit_cost: "Cost / unit", cost_value: "Value at cost"},
  format: {resource_name: productCell, quantity: num, unit_cost: usd, cost_value: usd},
  sort: "cost_value", reverse: true
})
```
