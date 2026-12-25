---
title: Data quality
---

```js
import {rows, usd, dataTable} from "./components/util.js";
const status = await FileAttachment("data/pipeline_status.json").json();
const rec = rows(await FileAttachment("data/reconciliation.parquet").parquet());
const cover = rows(await FileAttachment("data/collection_days.parquet").parquet());
const gaps = cover.filter((d) => !d.has_statements || !d.has_value || !d.collector_ran || !d.has_stock || !d.has_employees);
```

# Data quality & pipeline

Every number on this site is rebuilt daily from raw game exports. Before publishing, the pipeline runs automated tests; the most important one checks that **the transaction ledger reconciles to the game's own cash-flow statement, to the dollar, for every game day.**

<div class="grid grid-cols-4">
  <div class="card"><h2>Tests passing</h2><span class="big">${status.tests.filter((t) => t.status === "pass").length} / ${status.tests.length}</span></div>
  <div class="card"><h2>Ledger transactions</h2><span class="big">${status.ledger_rows.toLocaleString()}</span><br>${status.ledger_from?.slice(0, 10)} → ${status.ledger_to?.slice(0, 10)}</div>
  <div class="card"><h2>Raw files stored</h2><span class="big">${status.raw_files}</span><br>${status.collection_days} collection day(s)</div>
  <div class="card"><h2>Last collection</h2><span class="big">${status.last_collection}</span></div>
</div>

## Missing days

${gaps.length ? html`<p><b>${gaps.length}</b> of the ${cover.length} days since the collector started (${cover[0]?.report_day}) are missing something. Money and the statements fill in on the next run (the ledger and the last 30 days of statements are read again); the warehouse and employee snapshots of a game day the collector missed cannot be rebuilt.</p>` : html`<p>Every closed day has all its data.</p>`}

```js
const yes = (v) => (v ? "yes" : "—");
dataTable(gaps, {filename: "missing-days",
  columns: ["report_day", "collector_ran", "ledger_rows", "has_statements", "has_value", "has_stock", "has_employees"],
  header: {report_day: "Game day", collector_ran: "Collector ran", ledger_rows: "Ledger rows", has_statements: "Statements", has_value: "Value & rank", has_stock: "Warehouse", has_employees: "Employees"},
  format: {collector_ran: yes, has_statements: yes, has_value: yes, has_stock: yes, has_employees: yes},
  sort: "report_day", reverse: true, rows: 10
})
```

## Ledger vs. cash-flow statement (difference should be 0)

```js
dataTable(rec, {filename: "reconciliation",
  columns: ["report_day", "has_ledger", "diff_retail", "diff_customers", "diff_suppliers", "diff_to_exchange", "diff_executives", "diff_interest", "diff_total"],
  header: {report_day: "Game day", has_ledger: "Ledger loaded", diff_retail: "Retail", diff_customers: "Customers", diff_suppliers: "Suppliers", diff_to_exchange: "Exchange", diff_executives: "Executives", diff_interest: "Interest", diff_total: "All lines"},
  format: {diff_retail: usd, diff_customers: usd, diff_suppliers: usd, diff_to_exchange: usd, diff_executives: usd, diff_interest: usd, diff_total: usd},
  sort: "report_day", reverse: true
})
```

## Test results

```js
dataTable(status.tests, {filename: "tests", sort: "status"})
```

## How it works

```
Sim Companies (your logged-in browser)
  └─ userscript collector — once a day after 05:00 Warsaw, 7 read-only requests
       └─ one git commit → data/raw/<date>/  (CSV + JSON, never edited)
            └─ GitHub Actions
                 ├─ fetch_simcotools.py → public company and realm data (4 requests, committed too)
                 ├─ load_raw.py  → DuckDB raw layer (as collected, with checksums)
                 ├─ dbt  → clean (typed, de-duplicated) → game: 7 tables (one row = one thing) → reporting (saved queries)
                 ├─ dbt test  → reconciliation & integrity checks (publish blocked on failure)
                 └─ Observable Framework → static site on GitHub Pages
```

## Explore further

- [Data lineage & column docs (dbt)](./dbt-docs/index.html): every table, column and test, with the graph from raw files to reports.
- [Query it in your browser](./sql): run your own SQL on every table on the Data & SQL page.
- [Download the warehouse](./download/virtualceo.duckdb): the full DuckDB database. Open it with `duckdb virtualceo.duckdb` and query `game.company_profile`.
