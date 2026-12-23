import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select 'sale' as kind, day as report_day, holder_name, bonds_count, amount from work.bonds
union all
select 'interest', day, holder_name, null, amount from work.bond_payments
""")
