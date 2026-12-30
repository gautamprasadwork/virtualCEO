---
title: Data & methods
toc: false
---

```js
import {loadManifest, openDatabase, toRows, editor, resultView, tableCards} from "./components/sqlconsole.js";
import {rows, dataTable} from "./components/util.js";
import {takeaways, nextPage} from "./components/story.js";
const I = await FileAttachment("data/insights.json").json();
const status = await FileAttachment("data/pipeline_status.json").json();
const cover = rows(await FileAttachment("data/collection_days.parquet").parquet());
const gaps = cover.filter((d) => !d.has_statements || !d.has_value || !d.collector_ran || !d.has_stock || !d.has_employees);
const examples = await FileAttachment("data/sql-examples.json").json();
const manifest = await loadManifest();
```

# Data & methods

```js
display(takeaways(I.say.data));
```

<div class="kpis trust">
  <div class="kpi"><span>Days reconciled to the game's books</span><b>${I.recon.ok} / ${I.recon.days}</b><small>to the dollar, every game day</small></div>
  <div class="kpi"><span>Automated tests passing</span><b>${status.tests.filter((t) => t.status === "pass").length} / ${status.tests.length}</b><small>run before every publish</small></div>
  <div class="kpi"><span>Ledger rows modelled</span><b>${I.rows.trade_rows.toLocaleString()}</b><small>from ${I.rows.files} raw files</small></div>
  <div class="kpi"><span>Days collected</span><b>${I.rows.collection_days}</b><small>${gaps.length ? `${gaps.length} with a gap` : "no gaps"}</small></div>
</div>

## How it works

<div class="pipeline">
  <div><b>1 · Collect</b><span>A read-only browser script saves the game's own statements, ledger and snapshots once a day; public simcotools.com data is added by GitHub Actions.</span></div>
  <div><b>2 · Store</b><span>Raw files are versioned in a public GitHub repository, so every number can be traced back to its source file.</span></div>
  <div><b>3 · Model</b><span>DuckDB + dbt: raw → clean → 7 business tables + 3 reports, with 89 tests (uniqueness, relationships, reconciliation).</span></div>
  <div><b>4 · Publish</b><span>Observable Framework builds this static site on every upload; GitHub Pages hosts it, with no server to run.</span></div>
</div>

The whole company in **10 tables**: 7 data tables and 3 ready-made reports, each queryable by its plain name (`trade`, `companies`, `products`…). The SQL console runs **in your browser** with DuckDB; nothing is sent to a server.

## How the tables connect

```js
// schema.svg is drawn from schema.mmd (Mermaid) when the tables change
display(html`<div class="schema-img"><img src=${await FileAttachment("schema.svg").url()} alt="How the tables connect"></div>`);
```

<p class="hint"><code>company_profile</code>, <code>employees</code>, <code>buildings</code> and <code>stock</code> also join to each other on <code>day</code>. The reports (<code>daily_kpis</code>, <code>reconciliation_checks</code>, <code>trade_matches</code>) are built from these and join on <code>day</code> or <code>product_id</code>.</p>

## What each table holds

<table class="report tlist"><tbody>
<tr><td><code>companies</code></td><td>Your company and every company you have traded with, with how they relate to you (supplier, customer…).</td></tr>
<tr><td><code>company_profile</code></td><td>Your company one row per game day: value, rank, level, balance sheet, profit, cash flow, bonuses, economy phase.</td></tr>
<tr><td><code>employees</code></td><td>Your executives per day: role, salary, age and skills.</td></tr>
<tr><td><code>buildings</code></td><td>Your buildings per day: type, level and what each was doing.</td></tr>
<tr><td><code>stock</code></td><td>Your warehouse per day: units and value of every product and quality.</td></tr>
<tr><td><code>trade</code></td><td>Every money movement: each sale and purchase (stores, contracts, exchange), salaries, fees, bonds, construction.</td></tr>
<tr><td><code>products</code></td><td>The game's product catalogue: recipe, where it is made and sold, speed, transport.</td></tr>
<tr><td><code>daily_kpis</code></td><td>Report: one row per day with the headline numbers (sales, profit, margins, rank, value).</td></tr>
<tr><td><code>reconciliation_checks</code></td><td>Report: our totals minus the game's own statements per day (all zeros = the books match).</td></tr>
<tr><td><code>trade_matches</code></td><td>Report: each sale matched to the purchases it came from (first in, first out), with profit and holding time.</td></tr>
</tbody></table>

## Run your own query

```js
const ed = editor(examples);
```

```js
const progress = html`<p class="hint">Loading tables…</p>`;
display(progress);
const db = await openDatabase(DuckDBClient, manifest, (n, total) => (progress.textContent = `Loading tables… ${n} / ${total}`));
progress.textContent = `Ready: ${manifest.tables.length} tables. Pick an example or write your own, then press Run.`;
```

<div id="sql"></div>

```js
const query = view(ed);
```

```js
const result = await (async () => {
  const t0 = performance.now();
  try {
    const out = toRows(await db.query(query));
    return {...out, ms: Math.round(performance.now() - t0)};
  } catch (error) {
    return {error: String(error.message ?? error)};
  }
})();
```

```js
result.error
  ? html`<div class="sql-error"><b>The query failed.</b><pre>${result.error}</pre></div>`
  : resultView(result)
```

## The tables in detail

```js
display(tableCards(manifest, ed));
```

<details class="full-report"><summary><b>Data quality detail</b> <small>missing days and every test result</small></summary>

${gaps.length ? html`<p><b>${gaps.length}</b> of the ${cover.length} days since the collector started are missing something. Money and statements fill in on the next run; warehouse and employee snapshots of a missed game day cannot be rebuilt.</p>` : html`<p>Every closed day has all its data.</p>`}

```js
const yes = (v) => (v ? "yes" : "—");
display(dataTable(gaps, {filename: "missing-days",
  columns: ["report_day", "collector_ran", "ledger_rows", "has_statements", "has_value", "has_stock", "has_employees"],
  header: {report_day: "Game day", collector_ran: "Collector ran", ledger_rows: "Ledger rows", has_statements: "Statements", has_value: "Value & rank", has_stock: "Warehouse", has_employees: "Employees"},
  format: {collector_ran: yes, has_statements: yes, has_value: yes, has_stock: yes, has_employees: yes}, rows: 8}));
display(dataTable(status.tests, {filename: "tests", columns: ["test", "status", "failures"], header: {test: "Test", status: "Status", failures: "Failures"}, rows: 10}));
```

</details>

<div class="note">Prefer your own tools? <a href="./download/virtualceo.duckdb">Download the whole database</a> (DuckDB file) and open it with <code>duckdb virtualceo.duckdb</code>, DBeaver or the DuckDB UI. There the tables live in schemas: <code>game.trade</code>, <code>reporting.daily_kpis</code>.</div>

```js
display(nextPage(4));
```
