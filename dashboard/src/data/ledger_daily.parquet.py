import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select report_day, l.category, c.category_group, sum(amount) as amount, count(*) as txns from core.all_transactions l left join core.transaction_types c using (category) group by all
""")
