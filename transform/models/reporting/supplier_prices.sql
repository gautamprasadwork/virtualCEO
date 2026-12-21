-- What you actually paid, per item & quality & supplier (signed deals only, not chat quotes).
with g as (
    select resource_id, quality, partner_name,
        count(*) deals, sum(quantity) units,
        sum(contract_value) / nullif(sum(quantity),0) as avg_unit_price,
        min(unit_price) as best_unit_price, max(ts) as last_bought
    from {{ ref('contract_trades') }} where side = 'buy'
    group by resource_id, quality, partner_name
)
select *, rank() over (partition by resource_id, quality order by avg_unit_price) as price_rank from g
