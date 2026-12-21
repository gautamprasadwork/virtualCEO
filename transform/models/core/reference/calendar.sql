-- Calendar of game days covered by the data (report_day = day the books closed).
with bounds as (
    select least(min(report_day), (select min(report_day) from {{ ref('clean_report_days') }})) lo,
           greatest(max(report_day), (select max(report_day) from {{ ref('clean_report_days') }})) hi
    from {{ ref('clean_ledger_entries') }}
)
select
    d::date as date_day,
    year(d) as year, month(d) as month, week(d) as iso_week,
    dayname(d) as weekday, isodow(d) >= 6 as is_weekend,
    make_date(year(d), 12, 25) - d::date as days_to_xmas
from bounds, range(bounds.lo, bounds.hi + interval 1 day, interval 1 day) t(d)
