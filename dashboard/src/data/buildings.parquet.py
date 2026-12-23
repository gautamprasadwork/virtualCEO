import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select b.day as snapshot_date, b.building_id, b.building_name, b.building_category, b.level, b.is_busy,
       b.busy_with, b.busy_until, p.product_name as selling_product, p.sector, b.selling_quantity as selling_units, b.selling_price
from game.buildings b left join game.products p on p.product_id = b.selling_product_id
""")
