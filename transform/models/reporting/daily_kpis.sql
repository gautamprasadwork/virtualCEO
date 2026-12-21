{{ config(materialized='view') }}
-- Grain: one game day. The headline numbers for the dashboard.
with trade as (
    select day,
        sum(amount) filter (where channel = 'contract' and direction = 'sell') as contract_sales,
        sum(amount) filter (where channel = 'contract' and direction = 'buy')  as contract_purchases,
        sum(profit) filter (where channel = 'contract')                        as contract_profit,
        count(*)    filter (where channel = 'contract')                        as contracts,
        sum(amount) filter (where channel = 'store')                           as retail_revenue,
        sum(quantity) filter (where channel = 'store')                         as retail_units,
        sum(profit) filter (where channel = 'store')                           as retail_gross_profit
    from {{ ref('game_transactions') }} group by 1
), partners as (
    select day, partner_id, sum(amount) v
    from {{ ref('game_transactions') }} where channel = 'contract' group by all
), conc as (
    select day,
        sum(v) filter (where rk <= 3) / nullif(sum(v), 0) as top3_partner_share,
        count(distinct partner_id) as active_partners
    from (select *, row_number() over (partition by day order by v desc) rk from partners)
    group by 1
), interest as (
    select day, sum(amount) as interest_paid from {{ ref('game_bond_payments') }} group by 1
)
select
    c.day,
    c.economy_phase,
    c.realm_active_companies,
    d.rank                                        as company_rank,
    lag(d.rank) over w - d.rank                   as rank_gain,
    d.company_value,
    d.company_value - lag(d.company_value) over w as value_change,
    d.company_value / nullif(lag(d.company_value) over w, 0) - 1 as value_change_pct,
    d.sales,
    d.sales - d.cost_of_goods                     as gross_profit,
    (d.sales - d.cost_of_goods) / nullif(d.sales, 0) as gross_margin,
    d.net_profit                                  as net_income,
    d.net_profit / nullif(d.sales, 0)             as net_margin,
    d.stock_revaluation                           as other_comprehensive_income,
    d.construction_spend,
    d.net_profit + d.stock_revaluation            as total_comprehensive_income,
    d.cash, d.receivables                         as accounts_receivable,
    d.stock_at_cost                               as inventory_at_cost,
    1 - d.stock_value / nullif(d.stock_at_cost, 0) as valuation_allowance_pct,
    t.contracts, t.contract_sales, t.contract_purchases, t.contract_profit,
    t.retail_revenue, t.retail_units, t.retail_gross_profit,
    t.retail_gross_profit / nullif(t.retail_revenue, 0) as retail_margin,
    k.top3_partner_share, k.active_partners,
    i.interest_paid / nullif(d.net_profit, 0)     as interest_to_profit
from {{ ref('game_calendar') }} c
left join {{ ref('game_company_days') }} d on d.day = c.day
left join trade t on t.day = c.day
left join conc k on k.day = c.day
left join interest i on i.day = c.day
window w as (order by c.day)
