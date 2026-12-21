import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- stock on hand at cost, and at the exchange's last close for that product and quality (simcotools.com)
select s.day as snapshot_date, s.product_id as resource_id, p.product_name as resource_name, p.sector,
       s.quality, s.quantity, s.total_cost as cost_value, s.total_cost / nullif(s.quantity, 0) as unit_cost,
       m.close_price as market_price, s.quantity * m.close_price as market_value
from game.stock_days s
asof left join game.market_days m on m.product_id = s.product_id and m.quality = s.quality and m.day <= s.day
left join game.products p on p.product_id = s.product_id
""")
