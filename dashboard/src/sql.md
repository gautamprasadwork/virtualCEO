---
title: Data & SQL
---

```js
import {loadManifest, openDatabase, toRows, editor, resultView, schemaBrowser} from "./components/sqlconsole.js";
const examples = await FileAttachment("data/sql-examples.json").json();
```

# Data & SQL

Every table behind this site, queryable with real SQL **in your browser**. Nothing is sent to a server: the tables (about 1 MB) are downloaded once and DuckDB runs on your computer. Pick an example or write your own, then press **Run**. Every result can be saved as CSV.

```js
const manifest = await loadManifest();
const progress = html`<p class="hint">Loading tables…</p>`;
display(progress);
const db = await openDatabase(DuckDBClient, manifest, (n, total) => (progress.textContent = `Loading tables… ${n} / ${total}`));
progress.textContent = `Ready: ${manifest.tables.length} tables in ${new Set(manifest.tables.map((t) => t.schema)).size} schemas.`;
```

```js
const ed = editor(examples);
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

## Tables

Start with **game**: 7 tables where one row is one thing (one company, one money movement, one day), every column is explained and every id joins by the same name (`product_id` → `products.product_id`). **reporting** holds ready-made answers built on them. Open a table to see its columns and three sample rows; click its name to query it.

```js
schemaBrowser(manifest, ed)
```

<div class="note">Prefer your own tools? <a href="./download/virtualceo.duckdb">Download the whole database</a> (DuckDB file, includes the raw layer) and open it with <code>duckdb virtualceo.duckdb</code>, DBeaver or the DuckDB UI.</div>
