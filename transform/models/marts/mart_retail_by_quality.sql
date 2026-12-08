select report_date, resource_id, quality,
    sum(units_est) units, sum(revenue) revenue, sum(cogs_est) cogs,
    sum(gross_profit_est) gross_profit,
    sum(gross_profit_est) / nullif(sum(revenue),0) as margin,
    sum(revenue) / nullif(sum(units_est),0) as avg_price,
    sum(cogs_est) / nullif(sum(units_est),0) as avg_unit_cogs
from {{ ref('fct_retail_sale') }} group by all
