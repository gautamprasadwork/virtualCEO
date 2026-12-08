import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select t.*, r.resource_name, l.report_date as sold_date from marts.mart_trade_lots t left join gold.dim_resource r using (resource_id) left join gold.fct_ledger l on l.transaction_id = t.sell_id
""")
