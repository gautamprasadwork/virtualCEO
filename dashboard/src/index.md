---
title: Company
toc: false
---

```js
import {usd, usdShort, num, pct0, shortDate, dateAxis, moneyAxis, MONEY_MARGIN} from "./components/util.js";
const P = await FileAttachment("profile.json").json();
const C = await FileAttachment("data/company.json").json();
const photo = await FileAttachment("ceo.jpg").url();
const first = C.first, last = C.last, now = C.latest;
const change = (a, b) => (a && b ? (b / a >= 10 ? `×${num(b / a)}` : `${b >= a ? "+" : ""}${pct0(b / a - 1)}`) : "");
const roles = {CEO: "Chief Executive", COO: "Operations", CFO: "Finance", CMO: "Marketing", CTO: "Technology"};
const roleLabel = (r) => (roles[r] ? `${r} · ${roles[r]}` : r);
const lineSum = d3.sum(C.lines, (d) => d.revenue);
const busy = {b: "under construction", p: "producing", s: "selling", r: "researching"};
```

<section class="cover">
  ${html`<img class="ceo" src=${photo} alt=${P.ceo_name}>`}
  <div>
    <p class="eyebrow">Company profile · ${P.realm}</p>
    <h1>${P.company}</h1>
    <p class="tagline">${P.tagline}</p>
    <p class="who"><b>${P.ceo_name}</b><br>${P.ceo_title}</p>
    <p class="facts">Founded ${P.founded} · Level ${now.level ?? "–"} (${now.level_name ?? ""}) · Credit rating ${now.credit_rating ?? "–"} · ${num(C.buildings.length)} buildings · ${num(C.leaders.length)} people on the management team</p>
  </div>
</section>

<blockquote class="letter">${P.letter.split(/\n\s*\n/).map((p) => html`<p>${p}</p>`)}<footer>— ${P.ceo_name}, ${P.ceo_title}</footer></blockquote>

## At a glance

<p class="hint">Latest closed game day, ${shortDate(last.day)}, compared with the first day on record, ${shortDate(first.day)}.</p>

<div class="autogrid glance">
  <div class="card"><h2>Company value</h2><span class="big">${usdShort(last.company_value)}</span><br>${change(first.company_value, last.company_value)} since ${shortDate(first.day)}</div>
  <div class="card"><h2>Rank</h2><span class="big">#${num(last.rank)}</span><br>up ${num(first.rank - last.rank)} places</div>
  <div class="card"><h2>Level</h2><span class="big">${now.level ?? "–"}</span><br>${now.xp && now.xp_to_next_level ? `${pct0(now.xp / now.xp_to_next_level)} to level ${now.level + 1}` : ""}</div>
  <div class="card"><h2>Cash</h2><span class="big">${usdShort(last.cash)}</span><br>stock ${usdShort(last.stock_value)} · debt ${usdShort(last.liabilities)}</div>
</div>

## What we do

<p class="hint">Revenue and profit of the last 30 days, by line of business.</p>

<div class="autogrid lines">
${C.lines.map((l) => html`<div class="card"><h2>${l.line}</h2><span class="big">${usdShort(l.revenue)}</span><br>${pct0(l.revenue / lineSum)} of revenue · profit ${usdShort(l.profit)} (${pct0(l.profit / l.revenue)})<br><small>${num(l.deals)} sales</small></div>`)}
</div>

## Leadership

<div class="autogrid people">
${C.leaders.map((e) => html`<div class="card"><h2>${roleLabel(e.role)}</h2><b>${e.employee_name}</b><br><small>since ${shortDate(e.in_role_since)} · age ${e.age} · ${usd(e.daily_salary)}/day</small>
  <div class="skills">${["coo", "cfo", "cmo", "cto"].map((k) => html`<span class="${e.role.toLowerCase() === k ? "own" : ""}">${k.toUpperCase()} ${e["skill_" + k]}</span>`)}</div></div>`)}
</div>

## Operations

<p class="hint">Every building has a fixed number: type code plus the order it was built (numbers are never reused). Today:</p>

<div class="buildings">${C.buildings.map((b) => html`<div class="bld ${b.is_busy ? "busy" : "idle"}"><b>${b.no}</b><span>${b.type}</span><small>level ${b.level} · ${b.is_busy ? busy[b.busy_with] ?? "busy" : "idle"}</small></div>`)}</div>

---

# Report

<p class="hint">The numbers behind the company, from its own books.</p>

## Our story so far

<ol class="timeline">${C.story.map((s) => html`<li><time>${shortDate(s.day)}</time><b>${s.title}</b>${s.text ? html`<span>${s.text}</span>` : ""}</li>`)}</ol>

## Performance

```js
const daily = C.daily.map((d) => ({...d, day: new Date(d.day)}));
```

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Company value", width, height: 240, marginLeft: MONEY_MARGIN, x: dateAxis(width), y: moneyAxis({zero: true}),
    marks: [Plot.areaY(daily, {x: "day", y: "company_value", fill: "#16424C", fillOpacity: 0.08}),
            Plot.lineY(daily, {x: "day", y: "company_value", stroke: "#16424C", tip: true})]}))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Rank (lower is better)", width, height: 240, marginLeft: 56, x: dateAxis(width),
    y: {reverse: true, grid: true, label: null, tickFormat: (v) => d3.format(",")(v), ticks: 5},
    marks: [Plot.lineY(daily, {x: "day", y: "rank", stroke: "#16424C", tip: true})]}))}</div>
</div>

<table class="report">
  <thead><tr><th>Month</th><th>Sales</th><th>Net income</th><th>Margin</th><th>Value at month end</th><th>Rank at month end</th></tr></thead>
  <tbody>${C.monthly.map((m) => html`<tr><td>${m.month}</td><td>${usd(m.sales)}</td><td>${usd(m.net_income)}</td><td>${pct0(m.net_income / m.sales)}</td><td>${usd(m.company_value)}</td><td>#${num(m.rank)}</td></tr>`)}</tbody>
</table>

## Partners

<p class="hint">Largest contract partners of the last 30 days.</p>

<div class="grid grid-cols-2">
${["buy", "sell"].map((dir) => html`<div class="card"><h2>${dir === "buy" ? "We buy from" : "We sell to"}</h2><table class="report"><tbody>
  ${C.partners.filter((p) => p.direction === dir).map((p) => html`<tr><td>${p.partner_name}</td><td>${num(p.deals)} deals</td><td>${usd(p.amount)}</td></tr>`)}</tbody></table></div>`)}
</div>

## Financials

<div class="grid grid-cols-2">
  <div class="card"><h2>Balance sheet · ${shortDate(last.day)}</h2><table class="report"><tbody>
    <tr><td>Cash</td><td>${usd(last.cash)}</td></tr>
    <tr><td>Receivables</td><td>${usd(last.receivables)}</td></tr>
    <tr><td>Stock (market value)</td><td>${usd(last.stock_value)}</td></tr>
    <tr><td>Buildings</td><td>${usd(last.buildings_value)}</td></tr>
    <tr><td>Liabilities</td><td>−${usd(last.liabilities)}</td></tr>
    <tr class="total"><td>Company value</td><td>${usd(last.company_value)}</td></tr></tbody></table></div>
  <div class="card"><h2>That day's results</h2><table class="report"><tbody>
    <tr><td>Sales</td><td>${usd(last.sales)}</td></tr>
    <tr><td>Cost of goods</td><td>−${usd(last.cost_of_goods)}</td></tr>
    <tr class="total"><td>Net profit</td><td>${usd(last.net_profit)}</td></tr>
    <tr><td>Cash in / out</td><td>${usd(last.cash_in)} / ${usd(last.cash_out)}</td></tr>
    <tr><td>Books reconciled</td><td>${num(C.recon.ok)} of ${num(C.recon.days)} days match the game's statements</td></tr></tbody></table></div>
</div>

## How this report is built

<div class="pipeline">
  <div><b>1 · Collect</b><span>A read-only browser script saves the game's own statements and ledger once a day (${num(C.status.collection_days)} days so far, last ${C.status.last_collection}).</span></div>
  <div><b>2 · Store</b><span>Files land in a public GitHub repository; public simcotools.com data is added by GitHub Actions.</span></div>
  <div><b>3 · Model</b><span>DuckDB + dbt turn them into 7 clean tables, with automated tests that reconcile every day against the game's books.</span></div>
  <div><b>4 · Publish</b><span>This static site (Observable Framework) is rebuilt on every upload and hosted on GitHub Pages.</span></div>
</div>

## Explore the data

<div class="explore">
  <a href="./sql"><b>Database & SQL</b><span>Every table, how they connect, sample rows — and a console to run your own queries.</span></a>
  <a href="./performance"><b>Daily performance</b><span>Day-by-day KPIs with filters and drill-down.</span></a>
  <a href="./trading"><b>Trading</b><span>Every contract and exchange deal.</span></a>
  <a href="./partners"><b>Partners</b><span>Who we buy from and sell to.</span></a>
  <a href="./retail"><b>Stores</b><span>Retail sales and margins.</span></a>
  <a href="./production"><b>Production & buildings</b><span>Production runs and building activity.</span></a>
  <a href="./capital"><b>Capital & costs</b><span>Cash, stock, executives, bonds, overheads.</span></a>
  <a href="./quality"><b>Data quality</b><span>Test results, missing days, reconciliation.</span></a>
</div>
