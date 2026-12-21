import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select s.*, r.resource_name, r.sector from reporting.supplier_prices s left join core.products r using (resource_id)
""")
