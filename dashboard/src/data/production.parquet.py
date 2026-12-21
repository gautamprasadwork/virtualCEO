import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select r.transaction_id, r.time as ts, r.day as report_day, coalesce(r.product_name, '(no product)') as resource_name,
       p.sector, r.quality, r.quantity, case when r.direction = 'out' then r.amount else -r.amount end as cost,
       r.building_name, r.description
from game.production_runs r left join game.products p using (product_id)
""")
