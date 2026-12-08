---
title: Capital & costs
---

```js
import {rows, usd, usdShort, pct0, num, dateRange, inRange} from "./components/util.js";
const kpiAll = rows(await FileAttachment("data/kpi_daily.parquet").parquet()).filter((d) => d.cash != null);
const inv = rows(await FileAttachment("data/inventory.parquet").parquet());
const ledger = rows(await FileAttachment("data/ledger_daily.parquet").parquet());
const execs = rows(await FileAttachment("data/executives.parquet").parquet());
```

# Capital & costs

Where the money sits (cash, receivables, stock), how much stock has lost in value, and what the overheads cost.

```js
const range = view(dateRange(kpiAll.map((d) => d.report_date)));
```

```js
const k = kpiAll.filter((d) => inRange(d.report_date, range));
const last = k.at(-1) ?? {};
const snapDates = [...new Set(inv.map((d) => d.snapshot_date))].sort();
const invLast = inv.filter((d) => d.snapshot_date === snapDates.at(-1));
const costs = ledger.filter((d) => inRange(d.report_date, range) &&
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
    title: "Cash vs. receivables vs. stock", width, height: 280, y: {grid: true, tickFormat: "$.2s"}, color: {legend: true},
    marks: [Plot.lineY(k.flatMap((d) => [
      {day: new Date(d.report_date), kind: "Cash", v: d.cash},
      {day: new Date(d.report_date), kind: "Receivables", v: d.accounts_receivable},
      {day: new Date(d.report_date), kind: "Stock at cost", v: d.inventory_at_cost}]),
      {x: "day", y: "v", stroke: "kind", marker: true, tip: true})]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: `Stock on hand at cost (${snapDates.at(-1) ?? "–"})`, width, height: 280, marginLeft: 140, x: {grid: true, tickFormat: "$.2s"},
    marks: [Plot.barX(invLast, Plot.groupY({x: "sum"}, {y: (d) => `${d.resource_name} Q${d.quality}`, x: "cost_value", sort: {y: "-x", limit: 12}, tip: true}))]
  }))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Overhead costs per day", width, height: 260, y: {grid: true, tickFormat: "$.2s"}, color: {legend: true},
    marks: [Plot.barY(costs, {x: "report_date", y: (d) => -d.amount, fill: "category", tip: true})]
  }))}</div>
  <div class="card">

**Executive team (latest snapshot)**

${Inputs.table(execs.filter((d) => d.snapshot_date === d3.max(execs, (e) => e.snapshot_date)), {
  columns: ["role", "executive_name", "age", "daily_salary", "skill_coo", "skill_cfo", "skill_cmo", "skill_cto"],
  header: {role: "Role", executive_name: "Name", age: "Age", daily_salary: "Salary/day", skill_coo: "COO", skill_cfo: "CFO", skill_cmo: "CMO", skill_cto: "CTO"},
  format: {daily_salary: usd}
})}

  </div>
</div>
