{{ config(alias='company_history') }}
with src as (
    select payload, _file_date,
           (payload->>'date')::timestamptz as snapshot_ts
    from {{ source('raw','company_history') }}
), d as (
    select *, row_number() over (partition by snapshot_ts order by _file_date desc) rn from src
)
select
    snapshot_ts,
    cast(timezone('UTC', snapshot_ts) as date) as report_day,
    (payload->>'rank')::integer              as company_rank,
    (payload->>'total')::double              as company_value,
    (payload->>'currentAssets')::double      as current_assets,
    (payload->>'cashAndReceivables')::double as cash_and_receivables,
    (payload->>'inventory')::double          as inventory,
    (payload->>'nonCurrentAssets')::double   as non_current_assets,
    (payload->>'buildings')::double          as buildings,
    (payload->>'patents')::double            as patents,
    (payload->>'investmentInBonds')::double  as investment_in_bonds,
    (payload->>'deposits')::double           as deposits,
    -(payload->>'liabilities')::double       as liabilities
from d where rn = 1
