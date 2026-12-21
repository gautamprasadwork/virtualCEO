import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select t.*, t.product_id as resource_id, p.product_name as resource_name, p.sector, s.day as sold_date
from reporting.trade_matches t
left join game.products p on p.product_id = t.product_id
left join game.money_movements s on s.transaction_id = t.sell_id
""")
