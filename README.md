# virtualCEO

**Automated daily reporting on a simulated business:** a browser collector, an ELT pipeline (DuckDB + dbt), reconciliation tests and a public, always-on dashboard.

**Live dashboard:** https://gautamprasadwork.github.io/virtualCEO/

The business is my company in [Sim Companies](https://www.simcompanies.com), an online economy game where players produce, trade and retail goods with each other. The game exports real accounting data: a transaction ledger, income statement, balance sheet, cash-flow statement and warehouse stock. This project turns those exports into a small, tested data warehouse and a KPI dashboard that updates every day without manual work.

## Architecture

```mermaid
flowchart LR
    A[Game, logged-in browser] -->|userscript collector<br/>once a day after 05:00, read-only| B[(GitHub repo<br/>data/raw/YYYY-MM-DD/)]
    B -->|push triggers| C[GitHub Actions]
    P[simcotools.com public API] -->|fetch_simcotools.py, once a day| B
    C --> D[raw<br/>load_raw.py → DuckDB<br/>files stored verbatim]
    D --> E[clean<br/>dbt: typed, de-duplicated,<br/>partner & game-day parsing]
    E --> F[game<br/>dbt: the public model<br/>one row = one thing]
    F --> G[reporting<br/>KPIs, partners, trade matching,<br/>reconciliation]
    G --> H{dbt test}
    H -->|pass| I[Observable Framework<br/>static site → GitHub Pages]
    H -->|fail| J[publish blocked]
```

| Layer | Tool | What happens |
|---|---|---|
| Collect | JavaScript userscript (Tampermonkey), GitHub Git Data API | 7 read-only requests to the game once a day; all files go into **one commit** |
| Public data | Python, [simcotools.com API](https://simcotools.com/docs) | Market prices, economy phases, realm totals, building counts, company value history: about 100 polite requests once a day from GitHub Actions, saved as `data/raw/<date>/simcotools_*.json` and committed, so the game is asked 2 requests less |
| Store | Git (`data/raw/`) | Immutable raw files, one folder per day, full audit trail |
| `raw` | Python + DuckDB | Full refresh from all raw folders (idempotent); every file also kept as text with its SHA-256 (`raw.file_log`) |
| `clean` | dbt (views) | Typing, de-duplication (the ledger arrives with overlapping rows), parsing partner/product/side from free text and JSON, assigning each transaction to its **report day** with an as-of join |
| `lookup` | dbt seeds | The game catalogue (151 products, 345 recipe lines, 54 building types) taken once from the game's public static files, plus transaction types |
| `game` | dbt | The public model: 7 tables (companies, company_profile, employees, buildings, stock, trade, products) |
| `reporting` | dbt | Built on `game`: daily KPIs, partner summary, supplier prices, retail by quality, buy→sell trade matching (FIFO), reconciliation |
| Quality | dbt tests | Uniqueness, not-null, referential integrity, accepted values, plus 3 business checks (below) |
| Serve | Observable Framework (DuckDB-WASM in the browser), GitHub Pages | Static, always-on site with date-range filters; no server to sleep or pay for |

## Data quality: the numbers tie out

- **Ledger ↔ cash-flow statement.** For every closed game day, ledger totals per category must equal the game's own cash-flow lines (retail, customers, suppliers, exchange, executives, interest) to the dollar, and salaries and interest must equal the income statement.
- **Every ledger line counted once.** Each line in `trade` has exactly one movement type, and every amount is stored positive with a direction.
- **Balance sheet ↔ company value.** Assets minus liabilities must equal the reported company value.
- **Game ↔ simcotools.** The game's own company value and the public value from simcotools.com agree on every day both have.
- **No unknown items.** Every traded item must map to the resource dimension, so a game update can't silently drop rows.
- **Lot matching cross-check.** FIFO-matched lot margins agree with the profit the game itself books on each sale.

If any test fails, the site is not republished.

## Data model

Four layers, each a schema in one DuckDB file. Visitors only need **`game`**: one row = one thing,
every column described, ids join by the same name.

```
raw        files exactly as collected (+ file_log with SHA-256 checksums)
clean      the same tables, typed and de-duplicated
lookup     game catalogue kept in the repo (dbt seeds): products, recipes, building types, ledger types.
           Refresh with `node pipeline/extract_catalogue.mjs <index.js> <en.json>` (the game's public static files)

game       the public model: 7 tables
           companies        one company: you and every partner (role: supplier, customer, both, bond holder)
           company_profile  your company on one day: value, rank, level, finances, cash flow, bonds,
                            construction, overhead, speed bonuses, employee/building/stock totals, the economy
           employees        one employee on one day: role, salary, skills
           buildings        one of your buildings on one day: type, level, what it is doing or selling
           stock            one product+quality in the warehouse on one day: quantity, unit cost, total value
           trade            one money movement: every buy, sell, production run, salary, fee, bond, construction
           products         one product: details, recipe (a list), where it is made and sold

work       internal views over game.trade (transactions, production_runs, expenses, bonds, ...)
reporting  saved queries: daily_kpis · trade_matches (FIFO buy→sell) · reconciliation_checks
```

Design rules: few wide tables, one row = one thing; names are included so most questions need no join; money is
positive with a `direction`; partner ids are a hash of the name, so they never change; exact decimals.

Example query:

```sql
-- which product and quality earned the most in my stores between two dates
select product_name, quality, round(sum(quantity)) as units, round(sum(profit)) as profit
from game.trade
where channel = 'store' and day between date '2026-12-10' and date '2026-12-12'
group by product_name, quality
order by profit desc;
```

Full column-level docs and lineage graph: [`/dbt-docs`](https://gautamprasadwork.github.io/virtualCEO/dbt-docs/index.html).

## KPIs on the dashboard

Every page works for any product (trees today, rockets or BFRs tomorrow): products come from the data, nothing is hard-coded.

| Page | Questions it answers |
|---|---|
| Executive summary | How is the company doing? KPIs with trends, key takeaways, revenue mix, milestones |
| Sales & trading | Power BI-style dashboard over every deal, four tabs sharing one set of filters. **Overview:** KPIs vs. prior period, daily trend with date brush, profit calendar, business-line donut, products bubble chart, channel, quality, weekday-by-hour heatmap. **Profit breakdown:** treemap, waterfall and day-by-product stacked chart of where the profit came from, plus a product league table; pick a product for its totals and every trade. **Customers:** regular buyers (same product on ≥3 different days), when they buy, customer-to-product flow. **Deals:** full table with CSV export. Custom From/To period; every visual filters every other; the view is saved in the link |
| Growth & profitability | Where did the company value come from? Value bridge, weekly sales and margins, cash vs. stock |
| Operations | Are the assets working? Buildings map, utilisation, progress to next level, running costs, leadership |
| Data & methods | Can the numbers be trusted? Reconciliation and tests, pipeline, data model, in-browser SQL on every table |

On every page:

- **One filter bar** with quick buttons (Last 7 days, Last 30 days, All, one per month), dates, product, quality and partner where they apply, and **Group by Day / Week / Month** for every time chart. The choice carries over between pages and is kept in the address bar, so a filtered view can be shared as a link.
- **Click to drill down**: click any bar or dot to list the transactions behind it.
- **Download CSV** on every table, including drill-downs and SQL results (all rows, unformatted).

## Run it locally

```bash
pip install -r requirements.txt
make all                          # raw load → dbt run → dbt test
cd dashboard && npm ci && cd ..
make preview                      # build the site + SQL tables, open http://localhost:8000/virtualCEO/
```

## Repository layout

```
collector/   userscript that exports the game data and commits it
data/raw/    one folder per collection day (never edited)
pipeline/    raw loader (load_raw.py) and table export for the SQL page (export_tables.py)
transform/   dbt project: clean, game, reporting, lookup seeds, tests
dashboard/   Observable Framework site + data loaders
.github/     daily pipeline + Pages deployment
```

## Design notes

- **Full refresh over incremental:** the data is small (thousands of rows), so rebuilding from raw on every run is simpler and can't drift. Raw files are the single source of truth.
- **Collector sends ledger deltas:** after the first full export, only the last 3 days of the ledger are uploaded; the clean layer de-duplicates on transaction id.
- **Game day ≠ calendar day:** the game closes its books at ~01:10 UTC, so transactions are assigned to the statement period they belong to (as-of join on statement timestamps).
- **Exact retail units:** units are not exported; they are calculated as revenue ÷ price and kept fractional, because stores pay out in instalments (rounding them overstated gross profit by ~13%).
- **Fair-play friendly:** the collector only reads the player's own reports, once a day, with spaced requests. It never acts in the game.
