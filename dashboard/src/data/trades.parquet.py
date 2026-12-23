import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- every buy and sell (contracts, exchange, stores) in one file; pages pick the channel they show
select t.transaction_id, t.time as ts, t.day as report_day, t.channel, t.direction as side,
       t.partner_id, t.partner_name, t.product_id as resource_id, t.product_name as resource_name, p.sector,
       t.quality, t.quantity, t.unit_price, t.amount, t.unit_cost, t.cost, t.profit, t.store_name as building_name
from work.transactions t left join game.products p using (product_id)
""")
