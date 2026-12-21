import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- construction spend per day comes from the income statement (the ledger only logs the finished job)
select day as report_day, construction_spend as cost from game.company_days where construction_spend <> 0
""")
