import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select m.*, r.resource_name from marts.mart_retail_by_quality m left join gold.dim_resource r using (resource_id)
""")
