---
title: Database & SQL
---

```js
import {loadManifest, openDatabase, toRows, editor, resultView, tableCards} from "./components/sqlconsole.js";
const examples = await FileAttachment("data/sql-examples.json").json();
const manifest = await loadManifest();
```

# Database & SQL

The whole company in **10 tables**: 7 data tables and 3 ready-made reports. Every table can be queried by its plain name (`trade`, `companies`, `products`…). Below: how the tables connect, what is in each one, and a console where you can run any SQL. It runs **in your browser** with DuckDB; nothing is sent to a server.

## How the tables connect

```js
// schema.svg is drawn from schema.mmd (Mermaid) when the tables change
display(html`<div class="schema-img"><img src=${await FileAttachment("schema.svg").url()} alt="How the tables connect"></div>`);
```

<p class="hint"><code>company_profile</code>, <code>employees</code>, <code>buildings</code> and <code>stock</code> also join to each other on <code>day</code>. The reports (<code>daily_kpis</code>, <code>reconciliation_checks</code>, <code>trade_matches</code>) are built from these and join on <code>day</code> or <code>product_id</code>.</p>

## The tables

<p class="hint">Each card shows what one row is, every column with its meaning, and three sample rows. Click a table name to load it into the console.</p>

```js
const ed = editor(examples);
display(tableCards(manifest, ed));
```

## Run your own query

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

<div class="note">Prefer your own tools? <a href="./download/virtualceo.duckdb">Download the whole database</a> (DuckDB file) and open it with <code>duckdb virtualceo.duckdb</code>, DBeaver or the DuckDB UI. There the tables live in schemas: <code>game.trade</code>, <code>reporting.daily_kpis</code>.</div>
