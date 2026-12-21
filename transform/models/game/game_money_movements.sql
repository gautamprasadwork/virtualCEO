{{ config(alias='money_movements', materialized='table') }}
-- Grain: one ledger line. The ONE place the ledger is typed, signed and classified;
-- transactions, production_runs, expenses, bonds, bond_payments and building_upgrades are views over it.
-- Money is stored positive with a direction, as exact decimals.
with l as (select * from {{ ref('clean_ledger_entries') }})
select
    l.transaction_id,
    l.ts                                                    as time,
    l.report_day                                            as day,
    case
        when l.category in ('contract', 'market')                           then 'trade'
        when l.category = 'sales' and l.unit_price is not null              then 'trade'
        when l.category = 'production'                                      then 'production'
        when l.category = 'own bonds'                                       then 'bond_sale'
        when l.category = 'interest'                                        then 'bond_interest'
        when l.category = 'construction'                                    then 'upgrade'
        else 'expense'
    end                                                     as movement_type,
    case
        when l.category = 'sales' and l.unit_price is not null then 'store'
        when l.category = 'contract' then 'contract'
        when l.category = 'market'   then 'exchange'
    end                                                     as channel,
    l.category,
    case
        when l.category in ('contract', 'market') then l.side
        when l.category = 'sales' and l.unit_price is not null then 'sell'
        when l.amount < 0 then 'out'
        else 'in'
    end                                                     as direction,
    abs(l.amount)::decimal(18, 2)                           as amount,
    case when nullif(l.partner_name, '') is not null
         then ('0x' || substr(md5(lower(trim(l.partner_name))), 1, 12))::bigint end as partner_id,
    l.resource_id                                           as product_id,
    l.quality,
    case when l.category = 'sales' then l.amount / nullif(l.unit_price, 0)
         else l.quantity end::decimal(24, 8)                as quantity,
    l.unit_price::decimal(20, 4)                            as unit_price,
    case
        when l.category = 'sales' then l.unit_cogs
        when l.game_profit is not null and l.quantity > 0 then (abs(l.amount) - l.game_profit) / l.quantity
    end::decimal(24, 8)                                     as unit_cost,
    l.game_profit::decimal(18, 2)                           as game_profit,
    l.building_kind_id                                      as building_type_id,
    l.building_name,
    l.building_level,
    case
        when l.category = 'executive training' then l.details->>'executive_name'
        when l.category = 'executive poaching' then regexp_extract(l.description, '^Agency fees for (.+)$', 1)
    end                                                     as executive_name,
    try_cast(l.details->>'interest' as decimal(10, 4))      as interest_rate_pct_per_day,
    try_cast(l.details->>'bond_value' as decimal(18, 2))    as bond_value,
    case when l.category = 'own bonds' then try_cast(l.details->>'amount' as integer) end as bonds_count,
    l.description,
    l.is_open_period                                        as is_open_day
from l
