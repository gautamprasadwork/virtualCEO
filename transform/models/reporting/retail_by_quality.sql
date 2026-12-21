-- Grain: one product at one quality sold in your stores on one day.
select day as report_day, product_id as resource_id, product_name, quality,
    sum(quantity) units, sum(amount) revenue, sum(cost) cogs,
    sum(profit) gross_profit,
    sum(profit) / nullif(sum(amount), 0) as margin,
    sum(amount) / nullif(sum(quantity), 0) as avg_price,
    sum(cost) / nullif(sum(quantity), 0) as avg_unit_cogs
from {{ ref('game_transactions') }} where channel = 'store'
group by all
