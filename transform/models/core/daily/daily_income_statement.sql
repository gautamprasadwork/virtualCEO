select *, sales + cogs as gross_profit,
       (sales + cogs) / nullif(sales, 0) as gross_margin,
       net_income / nullif(sales, 0)     as net_margin,
       net_income + other_comprehensive_income as total_comprehensive_income
from {{ ref('clean_income_statement') }}
