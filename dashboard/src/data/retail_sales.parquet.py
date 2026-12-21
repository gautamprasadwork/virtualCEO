import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select s.transaction_id, s.ts, s.report_day, r.resource_name, r.sector, s.quality, s.building_name,
       s.unit_price, s.units, s.revenue, s.unit_cogs, s.cogs, s.gross_profit
from core.retail_sales s left join core.products r using (resource_id)
""")
