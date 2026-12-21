import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select t.transaction_id, t.time as ts, t.day as report_day, t.direction as side,
       t.partner_id, t.partner_name, t.product_id as resource_id, t.product_name as resource_name, p.sector,
       t.quality, t.quantity, t.unit_price, t.amount as contract_value, t.profit as game_profit,
       t.profit / nullif(t.cost, 0) as margin_on_cost
from game.transactions t left join game.products p using (product_id)
where t.channel = 'contract'
""")
