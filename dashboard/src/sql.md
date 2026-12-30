---
title: Database & SQL
---

```js
import {loadManifest, openDatabase, toRows, editor, resultView, tableCards} from "./components/sqlconsole.js";
const examples = await FileAttachment("data/sql-examples.json").json();
const manifest = await loadManifest();
```

# Database & SQL

The whole company in **10 tables**: 7 data tables and 3 ready-made reports. Every table can be queried by its plain name (`trade`, `companies`, `products`…). Below: how the tables connect, what each one holds, a console where you can run any SQL, and every table in detail. It runs **in your browser** with DuckDB; nothing is sent to a server.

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

<div class="note">Prefer your own tools? <a href="./download/virtualceo.duckdb">Download the whole database</a> (DuckDB file) and open it with <code>duckdb virtualceo.duckdb</code>, DBeaver or the DuckDB UI. There the tables live in schemas: <code>game.trade</code>, <code>reporting.daily_kpis</code>.</div>
