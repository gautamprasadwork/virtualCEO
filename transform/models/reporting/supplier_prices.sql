-- Grain: one product, quality and supplier: what you actually paid (signed contracts only).
with g as (
    select product_id as resource_id, product_name, quality, partner_id, partner_name,
        count(*) deals, sum(quantity) units,
        sum(amount) / nullif(sum(quantity), 0) as avg_unit_price,
        min(unit_price) as best_unit_price, max(time) as last_bought
    from {{ ref('game_transactions') }} where channel = 'contract' and direction = 'buy'
    group by all
)
select *, rank() over (partition by resource_id, quality order by avg_unit_price) as price_rank from g
