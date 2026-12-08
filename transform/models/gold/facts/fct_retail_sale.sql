-- Grain: one retail sale batch from one of your buildings.
-- Units are not exported; they are estimated as revenue / price.
select
    transaction_id, ts, report_date, resource_id, quality, building_name,
    unit_price,
    round(amount / nullif(unit_price, 0))           as units_est,
    amount                                          as revenue,
    unit_cogs,
    round(amount / nullif(unit_price, 0)) * unit_cogs as cogs_est,
    amount - round(amount / nullif(unit_price, 0)) * unit_cogs as gross_profit_est
from {{ ref('stg_ledger') }}
where category = 'sales' and unit_price is not null
