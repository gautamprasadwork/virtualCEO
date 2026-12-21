import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- each trade next to the exchange's average price (VWAP, simcotools.com) for the same product and quality
-- on that day, or the latest earlier day with trades. Exchange buys carry no quality, so they have no comparison.
select t.day as report_day, t.channel, t.direction as side, c.company_name as partner_name,
       p.product_name as resource_name, p.sector, t.quality, t.quantity, t.amount,
       t.quantity * m.vwap as market_value, m.day as market_day
from game.transactions t
asof left join game.market_days m
  on m.product_id = t.product_id and m.quality = t.quality and m.day <= t.day
left join game.companies c on c.company_id = t.partner_id
left join game.products p on p.product_id = t.product_id
where t.product_id is not null and t.quantity > 0
""")
