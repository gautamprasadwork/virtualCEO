import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select m.*, r.sector from reporting.retail_by_quality m left join game.products r on r.product_id = m.resource_id
""")
