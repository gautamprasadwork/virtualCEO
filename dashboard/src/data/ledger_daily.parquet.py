import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select report_date, l.category, c.category_group, sum(amount) as amount, count(*) as txns from gold.fct_ledger l left join gold.dim_category c using (category) group by all
""")
