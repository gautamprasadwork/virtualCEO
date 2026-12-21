select report_day, resource_id, quality,
    sum(units) units, sum(revenue) revenue, sum(cogs) cogs,
    sum(gross_profit) gross_profit,
    sum(gross_profit) / nullif(sum(revenue),0) as margin,
    sum(revenue) / nullif(sum(units),0) as avg_price,
    sum(cogs) / nullif(sum(units),0) as avg_unit_cogs
from {{ ref('retail_sales') }} group by all
