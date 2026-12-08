# virtualCEO

**Automated daily reporting on a simulated business:** a browser collector, an ELT pipeline (DuckDB + dbt), reconciliation tests and a public, always-on dashboard.

**Live dashboard:** https://gautamprasadwork.github.io/virtualCEO/

The business is my company in [Sim Companies](https://www.simcompanies.com), an online economy game where players produce, trade and retail goods with each other. The game exports real accounting data: a transaction ledger, income statement, balance sheet, cash-flow statement and warehouse stock. This project turns those exports into a small, tested data warehouse and a KPI dashboard that updates every day without manual work.

## Architecture

```mermaid
flowchart LR
    A[Game, logged-in browser] -->|userscript collector<br/>once a day after 05:00, read-only| B[(GitHub repo<br/>data/raw/YYYY-MM-DD/)]
    B -->|push triggers| C[GitHub Actions]
    C --> D[Bronze<br/>load_bronze.py → DuckDB<br/>files stored verbatim]
    D --> E[Silver<br/>dbt: typed, de-duplicated,<br/>partner & game-day parsing]
    E --> F[Gold<br/>dbt: star schema<br/>dims · facts · daily snapshots]
    F --> G[Marts<br/>KPIs, partners, FIFO lots,<br/>reconciliation]
    G --> H{dbt test}
    H -->|pass| I[Observable Framework<br/>static site → GitHub Pages]
    H -->|fail| J[publish blocked]
```

| Layer | Tool | What happens |
|---|---|---|
| Collect | JavaScript userscript (Tampermonkey), GitHub Git Data API | 9 read-only requests once a day; all files go into **one commit** |
| Store | Git (`data/raw/`) | Immutable raw files, one folder per day, full audit trail |
| Bronze | Python + DuckDB | Full refresh from all raw folders (idempotent); every file also kept as text with its SHA-256 |
| Silver | dbt | Typing, de-duplication (the ledger arrives with overlapping rows), parsing partner/item/side from free text and JSON, assigning each transaction to its **game day** with an as-of join |
| Gold | dbt | Star schema: 5 dimensions, 8 fact tables, 6 daily snapshot tables |
| Marts | dbt | Daily KPIs, partner summary, supplier prices, retail by quality, FIFO buy→sell matching, reconciliation |
| Quality | dbt tests | Uniqueness, not-null, referential integrity, accepted values, plus 3 business checks (below) |
| Serve | Observable Framework (DuckDB-WASM in the browser), GitHub Pages | Static, always-on site with date-range filters; no server to sleep or pay for |

## Data quality: the numbers tie out

- **Ledger ↔ cash-flow statement.** For every closed game day, ledger totals per category must equal the game's own cash-flow lines (retail, customers, suppliers, exchange, executives, interest) to the dollar.
- **Balance sheet ↔ company value.** Assets minus liabilities must equal the reported company value.
- **No unknown items.** Every traded item must map to the resource dimension, so a game update can't silently drop rows.
- **Lot matching cross-check.** FIFO-matched lot margins agree with the profit the game itself books on each sale.

If any test fails, the site is not republished.

## Data model

```
dim_date ─┐            ┌─ fct_contract        (buy/sell, partner, item, quality, price, profit)
dim_resource ─┤        ├─ fct_retail_sale     (store sales, est. units, COGS, gross profit)
dim_partner ──┼── fct_ledger ─┼─ fct_market_trade
dim_category ─┤        ├─ fct_production / fct_construction / fct_finance
dim_executive ┘        └─ (one ledger row → exactly one specialised fact)

daily snapshots: fct_company_daily (rank, value) · fct_pnl_daily · fct_balance_daily ·
                 fct_cashflow_daily · fct_inventory_snapshot · fct_exec_snapshot
marts:           mart_kpi_daily · mart_partner_summary · mart_supplier_prices ·
                 mart_retail_by_quality · mart_trade_lots (FIFO) · mart_reconciliation
```

Full column-level docs and lineage graph: [`/dbt-docs`](https://gautamprasadwork.github.io/virtualCEO/dbt-docs/index.html).

## KPIs on the dashboard

| Page | Questions it answers |
|---|---|
| Overview | How are rank and company value moving? How much of profit is real vs. stock revaluation? |
| Trading | Which items and deals make money? What margin does each purchase earn, and how long is stock held? |
| Partners | Who do I depend on (Pareto, top-3 share)? Who is supplier and customer at once? Who sold to me cheapest? |
| Retail | Profit per unit and margin by quality |
| Capital & costs | Cash vs. receivables vs. stock, write-downs, overheads, executive team |
| Data quality | Test results, reconciliation table, data freshness |

## Run it locally

```bash
pip install -r requirements.txt
make all                          # bronze → dbt run → dbt test
cd dashboard && npm ci && npm run dev
```

## Repository layout

```
collector/   userscript that exports the game data and commits it
data/raw/    one folder per collection day (never edited)
pipeline/    bronze loader
transform/   dbt project: silver, gold, marts, seeds, tests
dashboard/   Observable Framework site + data loaders
.github/     daily pipeline + Pages deployment
```

## Design notes

- **Full refresh over incremental:** the data is small (thousands of rows), so rebuilding from raw on every run is simpler and can't drift. Raw files are the single source of truth.
- **Collector sends ledger deltas:** after the first full export, only the last 3 days of the ledger are uploaded; silver de-duplicates on transaction id.
- **Game day ≠ calendar day:** the game closes its books at ~01:10 UTC, so transactions are assigned to the statement period they belong to (as-of join on statement timestamps).
- **Honest estimates:** retail units are not exported, so they are estimated as revenue ÷ price and labelled as estimates.
- **Fair-play friendly:** the collector only reads the player's own reports, once a day, with spaced requests. It never acts in the game.
