import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select c.*, r.resource_name, r.sector from gold.fct_contract c left join gold.dim_resource r using (resource_id)
""")
