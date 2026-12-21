import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select x.transaction_id, x.ts, x.report_day, coalesce(r.resource_name, '(no product)') as resource_name, r.sector, x.quality, x.quantity,
       -x.cost as cost, x.building_name, x.description
from core.production_runs x left join core.products r using (resource_id)
""")
