{{ config(alias='companies', materialized='table') }}
-- Grain: one company: yours, and every company you have dealt with.
-- Partner ids come from a hash of the name, so they never change between rebuilds.
with me as (
    select company_id, arg_max(company_name, snapshot_date) as company_name
    from {{ ref('clean_company_profile') }} group by 1
), partners as (
    select
        ('0x' || substr(md5(lower(trim(partner_name))), 1, 12))::bigint as company_id,
        arg_max(partner_name, ts) as company_name,
        min(report_day) as first_deal_day,
        max(report_day) as last_deal_day,
        count(*) filter (where side = 'buy')  as buys,
        count(*) filter (where side = 'sell') as sells
    from {{ ref('clean_ledger_entries') }}
    where nullif(partner_name, '') is not null
    group by 1
)
select company_id, company_name, true as is_me, null::date as first_deal_day, null::date as last_deal_day, 'me' as role
from me
union all
select company_id, company_name, false, first_deal_day, last_deal_day,
    case when buys > 0 and sells > 0 then 'both'
         when buys > 0 then 'supplier'
         when sells > 0 then 'customer'
         else 'bond holder' end
from partners
