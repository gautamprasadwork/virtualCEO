import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select t.transaction_id, t.time as ts, t.day as report_day, t.product_name as resource_name, p.sector,
       t.quality, t.store_name as building_name, t.unit_price, t.quantity as units, t.amount as revenue,
       t.unit_cost as unit_cogs, t.cost as cogs, t.profit as gross_profit
from game.transactions t left join game.products p using (product_id)
where t.channel = 'store'
""")
