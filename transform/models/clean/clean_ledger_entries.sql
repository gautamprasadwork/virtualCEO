{{ config(alias='ledger_entries') }}
-- One row per ledger transaction, typed and enriched.
-- Every collected file holds the full history, so rows are de-duplicated on id.
with src as (
    select *, row_number() over (partition by id order by _file_date desc) as rn
    from {{ source('raw','ledger_entries') }}
),
typed as (
    select
        id::bigint                         as transaction_id,
        "timestamp"::timestamptz           as ts,
        category,
        money::double                      as amount,
        description,
        try_cast(details as json)          as details,
        _file_date                         as loaded_from
    from src where rn = 1
),
parsed as (
    select
        t.*,
        -- partner: contracts carry it in the text, other categories in details
        case
            when category = 'contract' then regexp_extract(description, ' (?:signed by|from) (.+)$', 1)
            when category = 'market'   then coalesce(details->>'sellers', details->>'buyer')
            when category = 'interest' then details->>'owner'
            when category = 'own bonds' then details->>'buyer'
        end as partner_name,
        case
            when category = 'contract' and amount > 0 then 'sell'
            when category = 'contract' then 'buy'
            when category = 'market' and amount < 0 then 'buy'
            when category = 'market' then 'sell'
        end as side,
        case
            when category = 'contract' then regexp_extract(description, '^(.+) contract ', 1)
            when category = 'market'   then coalesce(nullif(regexp_extract(description, '^Bought (.+) on market$', 1), ''),
                                                     nullif(regexp_extract(description, '^(.+) market order filled$', 1), ''))
            when category = 'sales'    then regexp_extract(description, '^Sales of (.+)$', 1)
            when category = 'production' then coalesce(nullif(regexp_extract(description, '^Production of (.+)$', 1), ''),
                                                       nullif(regexp_extract(description, '^Nurturing (.+)$', 1), ''))
            when category = 'fees'     then regexp_extract(description, 'selling (.+)$', 1)
        end as resource_text,
        try_cast(details->>'resource' as integer)  as resource_id_raw,
        try_cast(details->>'quality'  as double)::integer as quality,
        try_cast(details->>'amount'   as double)   as quantity,
        try_cast(details->>'price'    as double)   as unit_price,
        try_cast(details->>'profit'   as double)   as game_profit,
        try_cast(details->>'unit_cogs' as double)  as unit_cogs,
        try_cast(details->>'building' as integer)  as building_kind_id,
        details->>'building_name'                  as building_name,
        try_cast(details->>'level' as integer)     as building_level
    from typed t
)
select
    p.* exclude (resource_id_raw),
    coalesce(p.resource_id_raw, r.resource_id) as resource_id,
    coalesce(s.report_day, cast(timezone('UTC', p.ts) + interval 23 hour as date)) as report_day,
    s.report_day is null as is_open_period
from parsed p
left join {{ ref('lookup_products') }} r on lower(r.resource_name) = lower(nullif(p.resource_text, ''))
asof left join {{ ref('clean_report_days') }} s on p.ts <= s.snapshot_ts
