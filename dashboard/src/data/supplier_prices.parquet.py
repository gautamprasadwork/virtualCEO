import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- one product, quality and supplier: what you actually paid (signed contracts only)
with g as (
    select product_id as resource_id, product_name, quality, partner_id, partner_name,
        count(*) deals, sum(quantity) units,
        sum(amount) / nullif(sum(quantity), 0) as avg_unit_price,
        min(unit_price) as best_unit_price, max(time) as last_bought
    from work.transactions where channel = 'contract' and direction = 'buy'
    group by all
)
select g.*, g.product_name as resource_name, p.sector,
       rank() over (partition by g.resource_id, g.quality order by g.avg_unit_price) as price_rank
from g left join game.products p on p.product_id = g.resource_id
""")
