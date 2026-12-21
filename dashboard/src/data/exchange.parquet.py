import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select e.*, r.resource_name, r.sector from core.exchange_trades e left join core.products r using (resource_id)
""")
