{{ config(alias='calendar', materialized='table') }}
-- Grain: one game day covered by the data, with what the whole realm looked like that day.
-- Economy phase: the game's own (collector), else simcotools' day summary, else simcotools' phase periods
-- (the last one covers the day that is still open).
with bounds as (
    select least(min(report_day), (select min(report_day) from {{ ref('clean_report_days') }})) lo,
           greatest(max(report_day), (select max(report_day) from {{ ref('clean_report_days') }})) hi
    from {{ ref('clean_ledger_entries') }}
)
select
    d::date                                   as day,
    date_trunc('week', d)::date               as week_start,
    strftime(d, '%Y-%m')                      as month,
    dayname(d)                                as weekday,
    coalesce(p.economy_phase, r.economy_phase,
             (select max(sp.economy_phase) from {{ ref('clean_simcotools_phases') }} sp
              where d::timestamptz >= sp.starts_at and d::timestamptz < sp.ends_at)) as economy_phase,
    d::date > (select max(report_day) from {{ ref('clean_report_days') }}) as is_open_day,
    r.active_companies                        as realm_active_companies,
    r.companies_value::decimal(20, 2)         as realm_companies_value,
    r.total_buildings                         as realm_buildings
from bounds, range(bounds.lo, bounds.hi + interval 1 day, interval 1 day) t(d)
left join {{ ref('clean_company_profile') }} p on p.snapshot_date = d::date
left join {{ ref('clean_simcotools_realm_days') }} r on r.day = d::date
