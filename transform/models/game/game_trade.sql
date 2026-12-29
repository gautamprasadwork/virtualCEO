{{ config(alias='trade', materialized='table') }}
-- Grain: one money movement (one ledger line): every buy, sell, production run, salary, fee,
-- bond sale, interest payment and construction payment. movement_type says which; channel says
-- where goods were traded (store, contract, exchange). Partner and product names are included.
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
    c.company_name                                          as partner_name,
    l.resource_id                                           as product_id,
    p.product_name,
    l.quality,
    case when l.category = 'sales' then l.amount / nullif(l.unit_price, 0)
         else l.quantity end::decimal(24, 8)                as quantity,
    l.unit_price::decimal(20, 4)                            as unit_price,
    case
        when l.category = 'sales' then l.unit_cogs
        when l.game_profit is not null and l.quantity > 0 then (abs(l.amount) - l.game_profit) / l.quantity
    end::decimal(24, 8)                                     as unit_cost,
    case
        when l.category = 'sales' then l.amount - l.unit_cogs * (l.amount / nullif(l.unit_price, 0))
        when l.game_profit is not null then l.game_profit
    end::decimal(18, 2)                                     as profit,
    -- some entries (e.g. "Restaurant reconstruction", luxury <-> economy) name the building but carry no id
    coalesce(l.building_kind_id,
             (select bt.building_type_id from {{ ref('lookup_building_types') }} bt
              where lower(bt.building_type_name) = lower(l.building_name)))  as building_type_id,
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
left join {{ ref('game_companies') }} c
  on c.company_id = case when nullif(l.partner_name, '') is not null
                         then ('0x' || substr(md5(lower(trim(l.partner_name))), 1, 12))::bigint end
left join {{ ref('lookup_products') }} p on p.product_id = l.resource_id
