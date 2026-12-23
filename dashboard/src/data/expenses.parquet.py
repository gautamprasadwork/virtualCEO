import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select day as report_day, type, direction, amount, product_name, executive_name, description from work.expenses
""")
