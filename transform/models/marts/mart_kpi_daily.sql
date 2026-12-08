-- One row per game day: the headline numbers for the dashboard.
with trade as (
    select report_date,
        sum(contract_value) filter (where side='sell') as contract_sales,
        sum(contract_value) filter (where side='buy')  as contract_purchases,
        sum(game_profit)                               as contract_profit,
        count(*)                                       as contracts
    from {{ ref('fct_contract') }} group by 1
), retail as (
    select report_date, sum(revenue) retail_revenue, sum(units_est) retail_units,
           sum(gross_profit_est) retail_gross_profit
    from {{ ref('fct_retail_sale') }} group by 1
), partners as (
    select report_date, partner_key, sum(contract_value) v
    from {{ ref('fct_contract') }} group by all
), conc as (
    select report_date,
        sum(v) filter (where rk <= 3) / nullif(sum(v),0) as top3_partner_share,
        count(distinct partner_key) as active_partners
    from (select *, row_number() over (partition by report_date order by v desc) rk from partners)
    group by 1
)
select
    d.date_day as report_date, d.days_to_xmas,
    co.company_rank, co.rank_gain, co.company_value, co.value_change, co.value_change_pct,
    p.sales, p.gross_profit, p.gross_margin, p.net_income, p.net_margin,
    p.other_comprehensive_income, p.total_comprehensive_income,
    b.cash, b.accounts_receivable, b.inventory_at_cost, b.valuation_allowance_pct,
    cf.net_cash_change,
    t.contracts, t.contract_sales, t.contract_purchases, t.contract_profit,
    r.retail_revenue, r.retail_units, r.retail_gross_profit,
    r.retail_gross_profit / nullif(r.retail_revenue,0) as retail_margin,
    c.top3_partner_share, c.active_partners,
    -p.bond_interest_expense / nullif(p.net_income,0) as interest_to_profit
from {{ ref('dim_date') }} d
left join {{ ref('fct_company_daily') }} co on co.report_date = d.date_day
left join {{ ref('fct_pnl_daily') }} p on p.report_date = d.date_day
left join {{ ref('fct_balance_daily') }} b on b.report_date = d.date_day
left join {{ ref('fct_cashflow_daily') }} cf on cf.report_date = d.date_day
left join trade t on t.report_date = d.date_day
left join retail r on r.report_date = d.date_day
left join conc c on c.report_date = d.date_day
