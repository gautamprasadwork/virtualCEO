-- One row per partner: who you trade with, how much, and what it earned you.
with c as (select * from {{ ref('contract_trades') }}),
agg as (
    select partner_key,
        count(*) as contracts,
        sum(contract_value) filter (where side='buy')  as bought_from,
        sum(contract_value) filter (where side='sell') as sold_to,
        sum(game_profit)                               as profit_from_sales,
        min(ts) as first_trade, max(ts) as last_trade,
        count(distinct report_day) as active_days,
        count(distinct resource_id) as distinct_items
    from c group by 1
)
select p.partner_name, p.partner_role, a.*,
    coalesce(a.sold_to,0) + coalesce(a.bought_from,0) as total_volume,
    (coalesce(a.sold_to,0) + coalesce(a.bought_from,0))
        / sum(coalesce(a.sold_to,0) + coalesce(a.bought_from,0)) over () as volume_share,
    a.profit_from_sales / nullif(a.sold_to - a.profit_from_sales, 0) as margin_on_cost
from agg a join {{ ref('trading_partners') }} p using (partner_key)
