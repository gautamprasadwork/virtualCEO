import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select s.day as snapshot_date, s.product_id as resource_id, p.product_name as resource_name, p.sector,
       s.quality, s.quantity, s.total_cost as cost_value, s.total_cost / nullif(s.quantity, 0) as unit_cost
from game.warehouse_days s left join game.products p using (product_id)
""")
