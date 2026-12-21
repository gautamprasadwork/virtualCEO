-- Grain: one partner you traded with by contract: how much, and what it earned you.
with agg as (
    select partner_id,
        count(*) as contracts,
        sum(amount) filter (where direction = 'buy')  as bought_from,
        sum(amount) filter (where direction = 'sell') as sold_to,
        sum(profit)                                   as profit_from_sales,
        min(time) as first_trade, max(time) as last_trade,
        count(distinct day) as active_days,
        count(distinct product_id) as distinct_items
    from {{ ref('game_transactions') }} where channel = 'contract'
    group by 1
)
select c.company_name as partner_name, c.role as partner_role, a.*,
    coalesce(a.sold_to, 0) + coalesce(a.bought_from, 0) as total_volume,
    (coalesce(a.sold_to, 0) + coalesce(a.bought_from, 0))
        / sum(coalesce(a.sold_to, 0) + coalesce(a.bought_from, 0)) over () as volume_share,
    a.profit_from_sales / nullif(a.sold_to - a.profit_from_sales, 0) as margin_on_cost
from agg a join {{ ref('game_companies') }} c on c.company_id = a.partner_id
