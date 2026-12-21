import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- construction spend per day comes from the income statement (the ledger only logs the finished job)
select report_day, -construction as cost from core.daily_income_statement where construction <> 0
""")
