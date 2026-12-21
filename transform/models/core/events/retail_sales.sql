-- Grain: one retail payout from one of your stores.
-- Stores pay out in instalments while an order sells, so one row can be worth
-- less than a whole unit. Units are not exported by the game; they are
-- calculated as revenue / price and kept fractional (no rounding), so gross
-- profit is exact: revenue - units x cost per unit.
select
    transaction_id, ts, report_day, resource_id, quality, building_name,
    unit_price,
    amount / nullif(unit_price, 0)                  as units,
    amount                                          as revenue,
    unit_cogs,
    amount / nullif(unit_price, 0) * unit_cogs      as cogs,
    amount - amount / nullif(unit_price, 0) * unit_cogs as gross_profit
from {{ ref('clean_ledger_entries') }}
where category = 'sales' and unit_price is not null
