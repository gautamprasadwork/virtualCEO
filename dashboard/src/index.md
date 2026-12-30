---
title: Company
toc: false
---

```js
import {usd, usdShort, num, pct0, shortDate, dateAxis, moneyAxis, MONEY_MARGIN} from "./components/util.js";
import {buildingsMap, milestoneTrack} from "./components/company.js";
const P = await FileAttachment("profile.json").json();
const C = await FileAttachment("data/company.json").json();
const photo = await FileAttachment("ceo.jpg").url();
const first = C.first, last = C.last, now = C.latest;
const grow = (a, b) => (a && b ? (b / a >= 10 ? `×${num(b / a)}` : `${b >= a ? "+" : ""}${pct0(b / a - 1)}`) : "");
const ROLE = {COO: "Operations", CFO: "Finance", CMO: "Marketing", CTO: "Technology"};
const LINE_COLOR = ["#16424C", "#2B6CB0", "#2F855A", "#C05621", "#805AD5", "#718096"];
const lines = C.lines.map((l, i) => ({...l, color: LINE_COLOR[i % LINE_COLOR.length]}));
const lineSum = d3.sum(lines, (d) => d.revenue);
const daily = C.daily.map((d) => ({...d, day: new Date(d.day)}));
const xpPct = now.xp && now.xp_to_next_level ? Math.min(1, now.xp / now.xp_to_next_level) : null;
```

<div class="dash-top">
  <div class="identity">
    ${html`<img class="ceo" src=${photo} alt=${P.ceo_name}>`}
    <div>
      <h1>${P.company}</h1>
      <p class="tagline">${P.tagline}</p>
      <p class="who"><b>${P.ceo_name}</b> · ${P.ceo_title}</p>
      <p class="facts">Founded ${P.founded} · ${P.realm}<br>Level ${now.level ?? "–"} ${now.level_name ? `(${now.level_name})` : ""} · rating ${now.credit_rating ?? "–"} · data to ${shortDate(last.day)}</p>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><span>Company value</span><b>${usdShort(last.company_value)}</b><small>${grow(first.company_value, last.company_value)} since ${shortDate(first.day)}</small></div>
    <div class="kpi"><span>Rank</span><b>#${num(last.rank)}</b><small>▲ ${num(first.rank - last.rank)} places since ${shortDate(first.day)}</small></div>
    <div class="kpi"><span>Profit, last 30 days</span><b>${usdShort(d3.sum(lines, (d) => d.profit))}</b><small>on ${usdShort(lineSum)} of sales</small></div>
    <div class="kpi"><span>Level ${now.level ?? "–"} → ${(now.level ?? 0) + 1}</span><b>${xpPct == null ? "–" : pct0(xpPct)}</b>
      ${html`<div class="bar"><div style=${{width: `${100 * (xpPct ?? 0)}%`}}></div></div>`}</div>
  </div>
</div>

<div class="grid grid-cols-2">
  <div class="card">
    <h2>Business mix · last 30 days</h2>
    ${html`<div class="mix">${lines.map((l) => html`<div style=${{flex: l.revenue, background: l.color}} title=${`${l.line}: ${pct0(l.revenue / lineSum)}`}></div>`)}</div>`}
    <table class="report mixtable"><thead><tr><th>Line</th><th>Revenue</th><th>Share</th><th>Margin</th></tr></thead><tbody>
      ${lines.map((l) => html`<tr><td><span class="dot" style=${{background: l.color}}></span>${l.line}</td><td>${usdShort(l.revenue)}</td><td>${pct0(l.revenue / lineSum)}</td><td>${pct0(l.profit / l.revenue)}</td></tr>`)}
    </tbody></table>
  </div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Company value", subtitle: `rank #${num(first.rank)} → #${num(last.rank)}`, width, height: 230, marginLeft: MONEY_MARGIN, marginRight: 56,
    x: dateAxis(width), y: moneyAxis({zero: true}),
    marks: [
      Plot.areaY(daily, {x: "day", y: "company_value", fill: "#16424C", fillOpacity: 0.08}),
      Plot.lineY(daily, {x: "day", y: "company_value", stroke: "#16424C", strokeWidth: 2, channels: {Rank: (d) => `#${num(d.rank)}`}, tip: true}),
      Plot.dot(daily.slice(-1), {x: "day", y: "company_value", fill: "#16424C", r: 3.5}),
      Plot.text(daily.slice(-1), {x: "day", y: "company_value", text: (d) => usdShort(d.company_value), dx: 6, textAnchor: "start", fontWeight: 700})
    ]}))}</div>
</div>

## Buildings

```js
display(buildingsMap(C.buildings));
```

## Leadership

<div class="chips">${C.leaders.map((e) => html`<div class="chip"><b>${e.employee_name}</b><span>${ROLE[e.role] ? `${e.role} · ${ROLE[e.role]}` : e.role}</span><small>${e.role in ROLE ? `skill ${e["skill_" + e.role.toLowerCase()]} · ` : ""}${usdShort(e.daily_salary)}/day</small></div>`)}</div>

## Milestones

```js
display(milestoneTrack(C.story));
```

<details class="full-report">
<summary><b>Full report</b> <small>CEO letter, monthly results, partners, financials, how this report is built</small></summary>

<blockquote class="letter">${P.letter.split(/\n\s*\n/).map((p) => html`<p>${p}</p>`)}<footer>— ${P.ceo_name}, ${P.ceo_title}</footer></blockquote>

<h3>Monthly results</h3>
<table class="report">
  <thead><tr><th>Month</th><th>Sales</th><th>Net income</th><th>Margin</th><th>Value at month end</th><th>Rank at month end</th></tr></thead>
  <tbody>${C.monthly.map((m) => html`<tr><td>${m.month}</td><td>${usd(m.sales)}</td><td>${usd(m.net_income)}</td><td>${pct0(m.net_income / m.sales)}</td><td>${usd(m.company_value)}</td><td>#${num(m.rank)}</td></tr>`)}</tbody>
</table>

<div class="grid grid-cols-2">
${["buy", "sell"].map((dir) => html`<div class="card"><h2>${dir === "buy" ? "Top suppliers" : "Top customers"} · last 30 days</h2><table class="report"><tbody>
  ${C.partners.filter((p) => p.direction === dir).map((p) => html`<tr><td>${p.partner_name}</td><td>${num(p.deals)} deals</td><td>${usdShort(p.amount)}</td></tr>`)}</tbody></table></div>`)}
</div>

<div class="grid grid-cols-2">
  <div class="card"><h2>Balance sheet · ${shortDate(last.day)}</h2><table class="report"><tbody>
    <tr><td>Cash</td><td>${usd(last.cash)}</td></tr>
    <tr><td>Receivables</td><td>${usd(last.receivables)}</td></tr>
    <tr><td>Stock (market value)</td><td>${usd(last.stock_value)}</td></tr>
    <tr><td>Buildings</td><td>${usd(last.buildings_value)}</td></tr>
    <tr><td>Liabilities</td><td>${usd(-last.liabilities)}</td></tr>
    <tr class="total"><td>Company value</td><td>${usd(last.company_value)}</td></tr></tbody></table></div>
  <div class="card"><h2>That day's results</h2><table class="report"><tbody>
    <tr><td>Sales</td><td>${usd(last.sales)}</td></tr>
    <tr><td>Cost of goods</td><td>${usd(-last.cost_of_goods)}</td></tr>
    <tr class="total"><td>Net profit</td><td>${usd(last.net_profit)}</td></tr>
    <tr><td>Cash in / out</td><td>${usdShort(last.cash_in)} / ${usdShort(last.cash_out)}</td></tr>
    <tr><td>Books reconciled</td><td>${num(C.recon.ok)} of ${num(C.recon.days)} days</td></tr></tbody></table></div>
</div>

<h3>How this report is built</h3>
<div class="pipeline">
  <div><b>1 · Collect</b><span>A read-only browser script saves the game's own statements and ledger once a day (${num(C.status.collection_days)} days so far).</span></div>
  <div><b>2 · Store</b><span>Files land in a public GitHub repository; public simcotools.com data is added by GitHub Actions.</span></div>
  <div><b>3 · Model</b><span>DuckDB + dbt build 7 clean tables, with tests that reconcile every day against the game's books.</span></div>
  <div><b>4 · Publish</b><span>This static site (Observable Framework) is rebuilt on every upload and hosted on GitHub Pages.</span></div>
</div>

</details>

## Explore the data

<div class="explore">
  <a href="./sql"><b>Database & SQL</b><span>Tables, how they connect, and a console for your own queries.</span></a>
  <a href="./performance"><b>Daily performance</b><span>Day-by-day KPIs with filters and drill-down.</span></a>
  <a href="./trading"><b>Trading</b><span>Every contract and exchange deal.</span></a>
  <a href="./partners"><b>Partners</b><span>Who we buy from and sell to.</span></a>
  <a href="./retail"><b>Stores</b><span>Retail sales and margins.</span></a>
  <a href="./production"><b>Production & buildings</b><span>Production runs and building activity.</span></a>
  <a href="./capital"><b>Capital & costs</b><span>Cash, stock, executives, bonds, overheads.</span></a>
  <a href="./quality"><b>Data quality</b><span>Test results, missing days, reconciliation.</span></a>
</div>
