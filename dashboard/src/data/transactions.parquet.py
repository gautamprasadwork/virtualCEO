import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- every ledger line, for drill-downs (signed: money in positive, money out negative)
select m.transaction_id, m.time as ts, m.day as report_day, m.category, m.movement_type as category_group,
       m.direction as side, c.company_name as partner_name, p.product_name as resource_name, p.sector,
       m.quality, case when m.direction in ('sell', 'in') then m.amount else -m.amount end as amount, m.description
from game.money_movements m
left join game.companies c on c.company_id = m.partner_id
left join game.products p using (product_id)
order by m.time
""")
