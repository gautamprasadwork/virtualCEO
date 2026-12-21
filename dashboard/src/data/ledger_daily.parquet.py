import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select day as report_day, category, movement_type as category_group,
       sum(case when direction in ('sell', 'in') then amount else -amount end) as amount, count(*) as txns
from game.money_movements group by all
""")
