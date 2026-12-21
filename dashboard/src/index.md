---
title: Overview
---

```js
import {rows, usd, usdShort, pct, pct0, num, day, dateAxis, moneyAxis, MONEY_MARGIN, shortDate, dataTable, pickable, drillHeader, productCell} from "./components/util.js";
import {filterBar, applyFilters, filterLabel, byGrain, lastByGrain, perGrain, grainTip} from "./components/filters.js";
const kpiAll = rows(await FileAttachment("data/kpi_daily.parquet").parquet()).filter((d) => d.company_rank != null || d.sales != null);
const txAll = rows(await FileAttachment("data/transactions.parquet").parquet());
const status = await FileAttachment("data/pipeline_status.json").json();
const realm = rows(await FileAttachment("data/realm.parquet").parquet());
```

```js
// The bar or dot the reader clicked (null = nothing selected).
const pick = Mutable(null);
const setPick = (v) => (pick.value = v);
```

# Company overview

<div class="note">Daily figures from the game's own books for <b>Shrek X65W</b> (Sim Companies, Magnates realm). One game day closes at ~02:10 Warsaw time. Last collection: <b>${status.last_collection}</b>. Economy: <b>${realm.at(-1)?.economy_phase ?? "–"}</b>. <b>Click any bar</b> to see the transactions behind it.</div>

```js
const f = view(filterBar({days: kpiAll.map((d) => d.report_day)}));
```

```js
f, setPick(null); // a new filter clears the old selection
```

```js
const kpi = applyFilters(kpiAll, f);
const tx = applyFilters(txAll, f);
const last = kpi.at(-1) ?? {}, first = kpi[0] ?? {};
const g = f.grain;
const kpiG = lastByGrain(kpi, g);
const realmLast = realm.filter((d) => d.report_day <= (last.report_day ?? "9999") && d.active_companies != null).at(-1) ?? {};
const sum = (k) => d3.sum(kpi, (d) => d[k]);
```


<div class="grid grid-cols-4">
  <div class="card"><h2>Rank (latest)</h2><span class="big">#${num(last.company_rank)}</span><br>${realmLast.active_companies ? `of ${num(realmLast.active_companies)} active companies (top ${d3.format(".1%")(last.company_rank / realmLast.active_companies)})` : ""}${first.company_rank && last.company_rank ? ` · ${num(first.company_rank - last.company_rank)} places in range` : ""}</div>
  <div class="card"><h2>Company value</h2><span class="big">${usdShort(last.company_value)}</span><br>${last.company_value / first.company_value >= 10 ? `×${num(last.company_value / first.company_value)}` : pct(last.company_value / first.company_value - 1)} in range</div>
  <div class="card"><h2>Net income (range)</h2><span class="big">${usdShort(sum("net_income"))}</span><br>margin ${pct0(sum("net_income") / sum("sales"))}</div>
  <div class="card"><h2>Comprehensive income</h2><span class="big">${usdShort(sum("total_comprehensive_income"))}</span><br>incl. stock revaluation</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Rank (lower is better)", subtitle: filterLabel(f), width, height: 260, marginLeft: 56,
    x: dateAxis(width), y: {reverse: true, grid: true, label: null, tickFormat: (v) => d3.format(",")(v), ticks: 5},
    marks: [Plot.lineY(kpiG, {x: "day", y: "company_rank", marker: true, tip: true, stroke: "#16424C"})]
  }))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Company value", subtitle: filterLabel(f), width, height: 260, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis({zero: true}),
    marks: [Plot.areaY(kpiG, {x: "day", y: "company_value", fill: "#16424C", fillOpacity: 0.08}),
            Plot.lineY(kpiG, {x: "day", y: "company_value", marker: true, tip: true, stroke: "#16424C"})]
  }))}</div>
</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Net income vs. stock revaluation ${perGrain(g)}`, subtitle: "click a bar for its transactions", width, height: 260, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, domain: ["Net income", "Revaluation (OCI)"], range: ["#2f855a", "#c05621"]},
    marks: [Plot.rectY([...byGrain(kpi, g, "net_income", () => "Net income", () => ({kind: "Net income"})),
                        ...byGrain(kpi, g, "other_comprehensive_income", () => "OCI", () => ({kind: "Revaluation (OCI)"}))],
              {x: "day", interval: g, y: "v", fill: "kind", inset: 1, tip: true, title: (d) => grainTip(d, d.kind, usd(d.v))}), Plot.ruleY([0])]
  }), setPick))}</div>
  <div class="card">${resize((width) => pickable(Plot.plot({
    title: `Where the sales came from, ${perGrain(g)}`, subtitle: "click a bar for those sales", width, height: 260, marginLeft: MONEY_MARGIN,
    x: dateAxis(width), y: moneyAxis(), color: {legend: true, domain: ["Contracts", "Stores"], range: ["#2b6cb0", "#2f855a"]},
    marks: [Plot.rectY([...byGrain(kpi, g, "contract_sales", () => "c", () => ({kind: "Contracts", category: "contract"})),
                        ...byGrain(kpi, g, "retail_revenue", () => "s", () => ({kind: "Stores", category: "sales"}))],
              {x: "day", interval: g, y: "v", fill: "kind", inset: 1, tip: true, title: (d) => grainTip(d, d.kind, usd(d.v))}), Plot.ruleY([0])]
  }), setPick))}</div>
</div>

```js
const drill = pick == null ? [] : tx.filter((d) => d.report_day >= pick.report_day && d.report_day <= (pick.report_day_to ?? pick.report_day) &&
  (!pick.category || (d.category === pick.category && (pick.category !== "contract" || d.side === "sell"))));
display(pick == null
  ? html`<p class="hint">Nothing selected. Click a bar in the two charts above to list its transactions here.</p>`
  : html`<div class="card">${drillHeader(`${pick.kind} · ${pick.report_day}${pick.report_day_to && pick.report_day_to !== pick.report_day ? " – " + pick.report_day_to : ""} · ${num(drill.length)} transactions · total ${usd(d3.sum(drill, (d) => d.amount))}`, () => setPick(null))}
    ${dataTable(drill, {filename: `transactions-${pick.report_day}`,
      columns: ["ts", "category", "side", "partner_name", "resource_name", "quality", "amount", "description"],
      header: {ts: "Time", category: "Type", side: "Side", partner_name: "Partner", resource_name: "Product", quality: "Q", amount: "Amount", description: "Description"},
      format: {ts: shortDate, amount: usd, resource_name: productCell}, sort: "amount", reverse: true, rows: 12})}</div>`);
```

## Day by day

```js
dataTable(kpi, {filename: "daily-kpis",
  columns: ["report_day", "company_rank", "company_value", "sales", "net_income", "gross_margin", "contracts", "contract_profit", "retail_margin", "top3_partner_share"],
  header: {report_day: "Day", company_rank: "Rank", company_value: "Value", sales: "Sales", net_income: "Net income", gross_margin: "Gross margin", contracts: "Contracts", contract_profit: "Contract profit", retail_margin: "Store margin", top3_partner_share: "Top-3 partner share"},
  format: {report_day: shortDate, company_value: usd, sales: usd, net_income: usd, contract_profit: usd, gross_margin: pct0, retail_margin: pct0, top3_partner_share: pct0, company_rank: num},
  sort: "report_day", reverse: true
})
```
