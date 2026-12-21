import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select c.*, r.resource_name, r.sector from core.contract_trades c left join core.products r using (resource_id)
""")
