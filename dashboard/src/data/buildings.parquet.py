import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select b.*, r.resource_name as selling_product, r.sector
from core.daily_buildings b left join core.products r on r.resource_id = b.selling_resource_id
""")
