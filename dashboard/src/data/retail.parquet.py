import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select m.*, r.resource_name, r.sector from reporting.retail_by_quality m left join core.products r using (resource_id)
""")
