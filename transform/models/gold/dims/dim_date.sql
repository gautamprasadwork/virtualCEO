-- Calendar of game days covered by the data (report_date = day the books closed).
with bounds as (
    select least(min(report_date), (select min(report_date) from {{ ref('stg_snapshots') }})) lo,
           greatest(max(report_date), (select max(report_date) from {{ ref('stg_snapshots') }})) hi
    from {{ ref('stg_ledger') }}
)
select
    d::date as date_day,
    year(d) as year, month(d) as month, week(d) as iso_week,
    dayname(d) as weekday, isodow(d) >= 6 as is_weekend,
    make_date(year(d), 12, 25) - d::date as days_to_xmas
from bounds, range(bounds.lo, bounds.hi + interval 1 day, interval 1 day) t(d)
