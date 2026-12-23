import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- every money movement, for drill-downs (signed: money in positive, money out negative)
select m.transaction_id, m.time as ts, m.day as report_day, m.category, m.movement_type as category_group,
       m.direction as side, m.partner_name, m.product_name as resource_name, p.sector,
       m.quality, case when m.direction in ('sell', 'in') then m.amount else -m.amount end as amount, m.description
from game.trade m
left join game.products p using (product_id)
order by m.time
""")
