-- Grain: one game day. Rank & company value with day-over-day change.
select
    report_day, company_rank,
    lag(company_rank) over w - company_rank           as rank_gain,       -- positive = climbed
    company_value,
    company_value - lag(company_value) over w         as value_change,
    company_value / nullif(lag(company_value) over w, 0) - 1 as value_change_pct,
    current_assets, cash_and_receivables, inventory, non_current_assets, liabilities
from {{ ref('clean_company_history') }}
window w as (order by report_day)
