# Every trade (sales and purchases) at deal level, for the cross-filtering Sales & trading dashboard.
# Columnar and dictionary-encoded to keep the file small: text values are stored once in "dict"
# and each row points to them by number.
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
import duckdb
from export import DB

con = duckdb.connect(DB, read_only=True)
rows = con.execute("""
  select t.transaction_id as id,
         strftime(t.day, '%Y-%m-%d') as day,
         hour(timezone('Europe/Warsaw', t.time)) as hour,
         isodow(timezone('Europe/Warsaw', t.time)) as dow,
         t.direction as side,
         case t.channel when 'store' then 'Store' when 'contract' then 'Contract' else 'Exchange' end as channel,
         case when t.direction = 'buy' then 'Purchases'
              when t.channel = 'store' then 'Retail (' || coalesce(p.sold_in, 'stores') || ')'
              when p.sold_in = 'Sales offices' then 'Aerospace wholesale'
              when p.sold_in in ('Xmas market', 'Halloween market', 'Beach market', 'Spring market') then 'Seasonal wholesale'
              else 'Other wholesale' end as line,
         coalesce(t.product_name, '(unknown)') as product,
         coalesce(p.sector, 'Other') as sector,
         case when t.channel = 'store' then 'Store customers' else coalesce(t.partner_name, '(unknown)') end as partner,
         t.quality, t.quantity::double as qty, t.amount::double as amount, t.profit::double as profit,
         coalesce(t.is_open_day, false) as open_day
  from game.trade t left join game.products p using (product_id)
  where t.movement_type = 'trade'
  order by t.time
""").fetchall()
cols = ["id", "day", "hour", "dow", "side", "channel", "line", "product", "sector", "partner",
        "quality", "qty", "amount", "profit", "open_day"]
CODED = ["day", "side", "channel", "line", "product", "sector", "partner"]
dicts = {c: [] for c in CODED}
index = {c: {} for c in CODED}
out = {c: [] for c in cols}
for r in rows:
    for c, v in zip(cols, r):
        if c in CODED:
            if v not in index[c]:
                index[c][v] = len(dicts[c]); dicts[c].append(v)
            v = index[c][v]
        elif isinstance(v, float):
            v = round(v, 4)
        elif isinstance(v, bool):
            v = int(v)
        out[c].append(v)
latest = con.execute("select max(day)::varchar from game.trade where not coalesce(is_open_day, false)").fetchone()[0]
json.dump({"n": len(rows), "cols": out, "dict": dicts, "last_closed_day": latest}, sys.stdout, separators=(",", ":"))
