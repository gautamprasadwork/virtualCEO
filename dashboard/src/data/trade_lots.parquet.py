import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select t.*, r.resource_name, r.sector, l.report_day as sold_date from reporting.trade_matches t left join core.products r using (resource_id) left join core.all_transactions l on l.transaction_id = t.sell_id
""")
