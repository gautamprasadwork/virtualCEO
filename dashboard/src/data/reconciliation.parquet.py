import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select *, day as report_day from reporting.reconciliation_checks order by day
""")
