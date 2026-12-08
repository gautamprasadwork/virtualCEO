---
title: Overview
---

```js
import {rows, usd, usdShort, pct, pct0, num, dateRange, inRange} from "./components/util.js";
const kpiAll = rows(await FileAttachment("data/kpi_daily.parquet").parquet()).filter((d) => d.company_rank != null || d.sales != null);
const status = await FileAttachment("data/pipeline_status.json").json();
```

# Company overview

<div class="note">Daily figures from the game's own books for <b>Shrek X65W</b> (Sim Companies, Magnates realm). One game day closes at ~02:10 Warsaw time. Last collection: <b>${status.last_collection}</b>.</div>

```js
const range = view(dateRange(kpiAll.map((d) => d.report_date)));
```

```js
const kpi = kpiAll.filter((d) => inRange(d.report_date, range));
const last = kpi.at(-1) ?? {}, first = kpi[0] ?? {};
const sum = (k) => d3.sum(kpi, (d) => d[k]);
```

<div class="grid grid-cols-4">
  <div class="card"><h2>Rank (latest)</h2><span class="big">#${num(last.company_rank)}</span><br>${first.company_rank && last.company_rank ? `${num(first.company_rank - last.company_rank)} places in range` : ""}</div>
  <div class="card"><h2>Company value</h2><span class="big">${usdShort(last.company_value)}</span><br>${pct(last.company_value / first.company_value - 1)} in range</div>
  <div class="card"><h2>Net income (range)</h2><span class="big">${usdShort(sum("net_income"))}</span><br>margin ${pct0(sum("net_income") / sum("sales"))}</div>
  <div class="card"><h2>Comprehensive income</h2><span class="big">${usdShort(sum("total_comprehensive_income"))}</span><br>incl. stock revaluation</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Rank (lower is better)", width, height: 260, y: {reverse: true, grid: true, label: "rank"},
    marks: [Plot.lineY(kpi, {x: (d) => new Date(d.report_date), y: "company_rank", marker: true, tip: true})]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Company value", width, height: 260, y: {grid: true, tickFormat: "$.2s"},
    marks: [Plot.lineY(kpi, {x: (d) => new Date(d.report_date), y: "company_value", marker: true, tip: true})]
  }))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Net income vs. stock revaluation per day", width, height: 260,
    y: {grid: true, tickFormat: "$.2s"}, color: {legend: true},
    marks: [Plot.barY(kpi.flatMap((d) => [
              {day: d.report_date, kind: "Net income", v: d.net_income},
              {day: d.report_date, kind: "Revaluation (OCI)", v: d.other_comprehensive_income}]),
              {x: "day", y: "v", fill: "kind", tip: true, filter: (d) => d.v != null}), Plot.ruleY([0])]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Where the sales came from", width, height: 260, y: {grid: true, tickFormat: "$.2s"}, color: {legend: true},
    marks: [Plot.barY(kpi.flatMap((d) => [
              {day: d.report_date, kind: "Contracts", v: d.contract_sales},
              {day: d.report_date, kind: "Retail", v: d.retail_revenue}]),
              {x: "day", y: "v", fill: "kind", tip: true, filter: (d) => d.v != null})]
  }))}</div>
</div>

```js
Inputs.table(kpi, {
  columns: ["report_date", "company_rank", "company_value", "sales", "net_income", "gross_margin", "contracts", "contract_profit", "retail_margin", "top3_partner_share"],
  header: {report_date: "Day", company_rank: "Rank", company_value: "Value", sales: "Sales", net_income: "Net income", gross_margin: "Gross margin", contracts: "Contracts", contract_profit: "Contract profit", retail_margin: "Retail margin", top3_partner_share: "Top-3 partner share"},
  format: {company_value: usd, sales: usd, net_income: usd, contract_profit: usd, gross_margin: pct0, retail_margin: pct0, top3_partner_share: pct0, company_rank: num},
  sort: "report_date", reverse: true
})
```
