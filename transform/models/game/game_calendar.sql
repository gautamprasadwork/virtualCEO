{{ config(alias='calendar', materialized='table') }}
-- Grain: one game day covered by the data.
with bounds as (
    select least(min(report_day), (select min(report_day) from {{ ref('clean_report_days') }})) lo,
           greatest(max(report_day), (select max(report_day) from {{ ref('clean_report_days') }})) hi
    from {{ ref('clean_ledger_entries') }}
), phase as (
    select snapshot_date as day,
           case economy_phase when 0 then 'recession' when 1 then 'normal' when 2 then 'boom' end as economy_phase
    from {{ ref('clean_company_profile') }}
)
select
    d::date                                   as day,
    date_trunc('week', d)::date               as week_start,
    strftime(d, '%Y-%m')                      as month,
    dayname(d)                                as weekday,
    ph.economy_phase,
    d::date > (select max(report_day) from {{ ref('clean_report_days') }}) as is_open_day
from bounds, range(bounds.lo, bounds.hi + interval 1 day, interval 1 day) t(d)
left join phase ph on ph.day = d::date
