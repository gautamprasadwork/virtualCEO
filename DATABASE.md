# virtualCEO database

One DuckDB file, rebuilt every day by GitHub Actions from the collector's CSV files and the public simcotools API.

- Whole database: [`virtualceo.duckdb`](https://gautamprasadwork.github.io/virtualCEO/download/virtualceo.duckdb)
- One table: `https://gautamprasadwork.github.io/virtualCEO/download/tables/<schema>.<table>.parquet`
- In the browser: the **Data & SQL** page

| Schema | What it holds |
|---|---|
| `game` | **7 data tables** (below). Start here. |
| `reporting` | 3 ready-made reports built on `game` |
| `raw`, `clean`, `lookup`, `work` | Pipeline steps. Not published. |

## Diagram

```mermaid
erDiagram
    companies ||--o{ company_profile : "one row per day"
    companies ||--o{ employees : employs
    companies ||--o{ buildings : owns
    companies ||--o{ stock : holds
    companies ||--o{ trade : "partner_id = other side"
    products  ||--o{ stock : product_id
    products  ||--o{ trade : product_id
    products  ||--o{ buildings : selling_product_id
    products  ||--o{ products : "recipe input_product_id"

    companies {
        bigint company_id PK
        varchar company_name
        boolean is_me
        varchar role
    }
    company_profile {
        bigint company_id PK, FK
        date day PK
        decimal company_value
        int rank
        decimal cash
        decimal net_profit
        varchar economy_phase
    }
    employees {
        bigint company_id FK
        date day PK
        bigint employee_id PK
        varchar role
        decimal daily_salary
    }
    buildings {
        bigint company_id FK
        date day PK
        bigint building_id PK
        varchar building_type_name
        int level
        int selling_product_id FK
    }
    stock {
        bigint company_id FK
        date day PK
        int product_id PK, FK
        int quality PK
        decimal quantity
        decimal total_value
    }
    trade {
        bigint transaction_id PK
        timestamp time
        varchar movement_type
        varchar direction
        decimal amount
        bigint partner_id FK
        int product_id FK
        decimal profit
    }
    products {
        int product_id PK
        varchar product_name
        list recipe
        varchar made_in
        varchar sold_in
    }
```

`company_profile`, `employees`, `buildings` and `stock` also join to each other on `(company_id, day)`.
Every row in `trade` is a movement of your company's money, so `trade` has no `company_id`.

## Days

`day` is always the **game day**. The game closes its books once a day at about 02:10 Warsaw time (01:10 UTC)
and names the day by the date it closes on, so game day 26 Dec runs from 25 Dec 02:10 to 26 Dec 02:10.
The latest day is still open (`is_open_day`) and fills in after it closes.

- Money (`trade`, statements in `company_profile`) is filed by the time it happened.
- Snapshots (`employees`, `buildings`, `stock`, and level, XP and bonuses in `company_profile`) are taken when
  the collector runs and are filed under the game day it ran in. If it runs twice in one game day, the later one is kept.
- `economy_phase` is the phase when the day's books closed; the open day shows the phase now.

## Tables

### `companies`: one row per company
Your company and every company you have dealt with.

| Column | Meaning |
|---|---|
| `company_id` | Id. Yours is the game id (5995885); partners' ids are made from their name. |
| `company_name` | Name |
| `is_me` | True for your company |
| `first_deal_day`, `last_deal_day` | First and last day you traded with them |
| `role` | `me`, `supplier`, `customer`, `both` or `bond holder` |

### `company_profile`: one row per company per day
Key: `company_id` + `day`.

| Group | Columns |
|---|---|
| Day | `day`, `is_open_day` (today, not finished yet) |
| Standing | `company_value`, `rank`, `eva_rank`, `level`, `level_name`, `xp`, `xp_to_next_level`, `credit_rating`, `max_buildings` |
| Balance sheet | `cash`, `receivables`, `stock_value`, `stock_at_cost`, `buildings_value`, `liabilities` |
| Income statement | `sales`, `cost_of_goods`, `net_profit`, `stock_revaluation` |
| Cash flow | `cash_in`, `cash_out`, `net_cash_flow` |
| Bonds and building | `bonds_sold`, `bond_interest_paid`, `construction_spend` |
| Bonuses | `admin_overhead_pct` (accounting overhead), `sales_speed_bonus_pct` (game total: base + executives), `production_speed_bonus_pct` |
| Counts | `workers`, `employees`, `employees_daily_salary`, `buildings`, `warehouse_value` |
| Economy | `economy_phase` (when the day closed), `realm_active_companies`, `realm_companies_value`, `realm_buildings` |

### `employees`: one row per executive per day
Key: `day` + `employee_id`.

| Column | Meaning |
|---|---|
| `company_id`, `day` | Company and day |
| `employee_id`, `employee_name` | Executive |
| `role` | `COO`, `CFO`, `CMO` or `CTO` |
| `daily_salary` | Salary per day |
| `in_role_since`, `age` | When they started, age |
| `skill_coo`, `skill_cfo`, `skill_cmo`, `skill_cto` | Skill in each role |

### `buildings`: one row per building per day
Key: `day` + `building_id`.

| Column | Meaning |
|---|---|
| `company_id`, `day` | Company and day |
| `building_id`, `building_name` | Building |
| `building_type_id`, `building_type_name`, `building_category` | Type (for example Xmas market) and category (production, sales, research, seasonal, …) |
| `level` | Building level |
| `is_busy`, `busy_with`, `busy_until` | What it is doing and until when |
| `selling_product_id`, `selling_quantity`, `selling_price` | What a shop is selling now (→ `products`) |

### `stock`: one row per product and quality per day
Key: `day` + `product_id` + `quality`.

| Column | Meaning |
|---|---|
| `company_id`, `day` | Company and day |
| `product_id`, `quality` | Product (→ `products`) and quality |
| `quantity` | Units in the warehouse |
| `unit_cost` | Cost per unit |
| `total_value` | Cost of the whole lot = `cost_labour + cost_management + cost_bought_in + cost_materials` |

### `trade`: one row per money movement
Key: `transaction_id`. Amounts are always positive; `direction` says which way the money went.

| Column | Meaning |
|---|---|
| `transaction_id`, `time`, `day`, `is_open_day` | Id and when |
| `movement_type` | `trade`, `production`, `expense`, `upgrade`, `bond_sale`, `bond_interest` |
| `channel` | For trades: `store`, `contract` or `exchange` |
| `category` | Game category, for example `sales`, `contract`, `market`, `fees`, `taxes`, `executive salaries` |
| `direction` | `buy` / `sell` for trades, `in` / `out` for the rest |
| `amount` | Money |
| `partner_id`, `partner_name` | Other company (→ `companies`) |
| `product_id`, `product_name`, `quality`, `quantity`, `unit_price`, `unit_cost` | What was traded |
| `profit` | Shop sales: `amount − unit_cost × units`. Others: the game's profit. |
| `building_type_id`, `building_name`, `building_level` | Building involved (production, upgrades) |
| `executive_name` | Executive involved (salaries, training) |
| `interest_rate_pct_per_day`, `bond_value`, `bonds_count` | Bond details |
| `description` | The game's text |

### `products`: one row per product
Key: `product_id`. Product facts from the game; the recipe is the same for every quality, so it is stored once.

| Column | Meaning |
|---|---|
| `product_id`, `product_name`, `sector` | Product |
| `recipe` | List of inputs: `input_product_id`, `input_name`, `quantity_per_unit` |
| `made_in`, `sold_in` | Building that makes it and building that sells it |
| `units_per_hour_level1` | Production speed at level 1 |
| `transport_per_unit` | Transport units needed |
| `is_exchange_tradable`, `is_research` | Flags |
| `production_season`, `retail_season` | Season, if any |

## Reports (`reporting`)

| Table | What it answers |
|---|---|
| `daily_kpis` | One row per day: value, rank, sales, profit, margins and their changes |
| `reconciliation_checks` | One row per day: our totals minus the game's statements. Every `diff_` column should be 0. |
| `trade_matches` | Each sale matched to the purchases it came from (first in, first out), with realised profit and hours held |

## Example

```sql
-- Profit per product sold in your shops
select product_name, sum(quantity) as units, sum(amount) as revenue, sum(profit) as profit
from game.trade
where channel = 'store'
group by product_name
order by profit desc;
```

```r
trade <- arrow::read_parquet("https://gautamprasadwork.github.io/virtualCEO/download/tables/game.trade.parquet")
```
