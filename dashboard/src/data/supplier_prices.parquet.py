import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select s.*, s.product_name as resource_name, r.sector from reporting.supplier_prices s left join game.products r on r.product_id = s.resource_id
""")
