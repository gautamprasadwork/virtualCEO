# Numbers and one-line takeaways for the five story pages. Takeaways are fixed-rule sentences
# built from the data (no generated text), so they change only when the numbers do.
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
import duckdb
from export import DB

con = duckdb.connect(DB, read_only=True)
def q(sql):
    r = con.execute(sql); cols = [c[0] for c in r.description]
    return [dict(zip(cols, [clean(v) for v in row])) for row in r.fetchall()]
def one(sql): return (q(sql) or [{}])[0]
def clean(v):
    if v is None: return None
    if hasattr(v, "isoformat"): return v.isoformat()
    if isinstance(v, (int, float, str, bool, list, dict)): return v
    try: return float(v)
    except Exception: return str(v)
def m(v):   # $1.2M style
    a = abs(v or 0); s = "-" if (v or 0) < 0 else ""
    return s + ("$%.1fB" % (a / 1e9) if a >= 1e9 else "$%.1fM" % (a / 1e6) if a >= 1e6 else "$%.0fk" % (a / 1e3) if a >= 1e3 else "$%.0f" % a)
pct = lambda v: "%.1f%%" % (100 * v) if v is not None else "–"

K = "(select * from reporting.daily_kpis where company_value is not null)"
first = one(f"select * from {K} order by day limit 1")
last = one(f"select * from {K} order by day desc limit 1")
days = one(f"select count(*) as n from {K}")["n"]
LINE = """case when t.channel = 'store' then 'Retail (' || coalesce(p.sold_in, 'stores') || ')'
               when p.sold_in = 'Sales offices' then 'Aerospace wholesale'
               when p.sold_in in ('Xmas market', 'Halloween market', 'Beach market', 'Spring market') then 'Seasonal wholesale'
               else 'Other wholesale' end"""

# ---------- growth: value bridge from zero to today, margins, balance mix
tot = one("""select sum(gross_profit) as gross, sum(net_income) as net, sum(other_comprehensive_income) as reval,
                    sum(total_comprehensive_income) as total from reporting.daily_kpis""")
bridge = [{"step": "Gross trading profit", "value": tot["gross"]},
          {"step": "Operating costs", "value": tot["net"] - tot["gross"]},
          {"step": "Stock revaluation", "value": tot["reval"]}]
weekly = q("""select date_trunc('week', day)::date as week, sum(sales) as sales, sum(gross_profit) as gross, sum(net_income) as net,
                     sum(gross_profit) / nullif(sum(sales), 0) gross_margin, sum(net_income) / nullif(sum(sales), 0) net_margin
              from reporting.daily_kpis group by 1 order by 1""")
balance = q(f"""select day, cash, inventory_at_cost as stock_at_cost, company_value from {K} order by day""")
daily = q(f"select day, company_value, company_rank as rank, net_income, sales from {K} order by day")

# ---------- commercial: products, lines, partners (last 30 closed days and all time)
sells = f"""(select t.*, {LINE} as line from game.trade t left join game.products p using (product_id)
             where t.movement_type = 'trade' and t.direction = 'sell')"""
products = q(f"""select day >= (select max(day) - 29 from {K}) as recent, product_name, line, sum(quantity) as units, sum(amount) as revenue, sum(profit) as profit
                 from {sells} where product_name is not null group by all""")
lines_week = q(f"""select date_trunc('week', day)::date as week, line, sum(amount) as revenue, sum(profit) as profit from {sells} group by all order by 1""")
customers = q(f"""select partner_name, sum(amount) as revenue from {sells} where channel = 'contract' and partner_name is not null
                  and day >= (select max(day) - 29 from {K}) group by 1 order by 2 desc""")
flows = q("""select product_name, direction, channel, partner_name, quantity, amount, unit_price, profit, day
             from game.trade where movement_type = 'trade' and product_name is not null and day >= (select max(day) - 29 from reporting.daily_kpis)""")

# ---------- operations
util = q("""select day, count(*) as buildings, count(*) filter (where is_busy) as busy from game.buildings
             where day in (select snapshot_date from clean.buildings) group by 1 order by 1""")   # days the game said what each building was doing
xp = q("select day, level, xp, xp_to_next_level from game.company_profile where xp is not null order by day")
costs = q("""select date_trunc('week', day)::date as week,
                    case when category like 'executive%' then 'Executives' when category in ('fees', 'taxes') then 'Fees & taxes'
                         when category = 'interest' then 'Interest' when category = 'construction' then 'Construction'
                         when category = 'production' then 'Production wages' else 'Other' end as cost,
                    sum(amount) as amount
             from game.trade where direction = 'out' and movement_type <> 'trade' and category <> 'own bonds' group by all order by 1""")

# ---------- trust
recon = one("select count(*) as days, count(*) filter (where abs(coalesce(diff_total, 0)) < 1) as ok from reporting.reconciliation_checks where has_ledger")
rows = one("select (select count(*) from game.trade) as trade_rows, (select count(distinct file_date) from raw.file_log) as collection_days, (select count(*) from raw.file_log) as files")

# ---------- takeaways (fixed rules)
r30 = [p for p in products if p["recent"]]
by_line = {}
for p in r30:
    l = by_line.setdefault(p["line"], {"line": p["line"], "revenue": 0, "profit": 0}); l["revenue"] += p["revenue"] or 0; l["profit"] += p["profit"] or 0
lines = sorted(by_line.values(), key=lambda l: -l["revenue"])
rev30 = sum(l["revenue"] for l in lines) or 1
top_rev = lines[0] if lines else None
top_margin = max(lines, key=lambda l: l["profit"] / l["revenue"] if l["revenue"] else 0) if lines else None
top_profit = max(lines, key=lambda l: l["profit"]) if lines else None
cust_total = sum(c["revenue"] for c in customers) or 1
top5 = sum(c["revenue"] for c in customers[:5]) / cust_total
xp_last = xp[-1] if xp else {}
xp_rate = None
if len(xp) >= 3:
    a, b = xp[-3], xp[-1]
    if b["level"] == a["level"]: xp_rate = (b["xp"] - a["xp"]) / 2
days_to_level = (xp_last["xp_to_next_level"] - xp_last["xp"]) / xp_rate if xp_rate else None
busy_now = util[-1] if util else {}

say = {
  "summary": [
    f"Company value grew from {m(first['company_value'])} to {m(last['company_value'])} in {days} days (×{last['company_value'] / first['company_value']:,.0f}), and rank rose from #{first['company_rank']:,} to #{last['company_rank']:,}.",
    f"{top_rev['line']} brings {pct(top_rev['revenue'] / rev30)} of revenue; {top_profit['line']} brings the most profit ({m(top_profit['profit'])} in the last 30 days)." if top_rev else "",
    f"The books match the game's own statements on {recon['ok']} of {recon['days']} days." ],
  "growth": [
    f"Today's {m(tot['total'])} company value breaks down into {m(tot['gross'])} gross trading profit, {m(tot['net'] - tot['gross'])} operating costs and {m(tot['reval'])} stock revaluation.",
    f"Net margin was {pct(tot['net'] / sum(w['sales'] or 0 for w in weekly))} over the period; the last full week ran at {pct(weekly[-2]['net_margin'])}." if len(weekly) > 1 else ""],
  "commercial": [
    f"{top_rev['line']} is the volume engine ({pct(top_rev['revenue'] / rev30)} of revenue at a {pct(top_rev['profit'] / top_rev['revenue'])} margin); {top_margin['line']} is the margin engine ({pct(top_margin['profit'] / top_margin['revenue'])})." if top_rev else "",
    f"The top 5 customers take {pct(top5)} of contract sales over the last 30 days."],
  "operations": [
    f"{busy_now.get('busy', 0)} of {busy_now.get('buildings', 0)} buildings are working today.",
    f"Level {xp_last.get('level')} is {pct(xp_last['xp'] / xp_last['xp_to_next_level'])} done; at the recent pace of {xp_rate:,.0f} XP a day, level {xp_last['level'] + 1} is about {days_to_level:,.1f} days away." if xp_rate and days_to_level and days_to_level > 0 else ""],
  "data": [
    f"{rows['collection_days']} days collected automatically, {rows['trade_rows']:,} ledger rows modelled into 7 tables, and {recon['ok']} of {recon['days']} days reconciled to the game's statements."],
}
say = {k: [s for s in v if s] for k, v in say.items()}

json.dump({"first": first, "last": last, "days": days, "bridge": bridge, "bridge_total": tot["total"], "weekly": weekly,
           "balance": balance, "daily": daily, "products": products, "lines_week": lines_week, "lines": lines,
           "customers": customers, "flows": flows, "util": util, "xp": xp, "xp_rate": xp_rate, "costs": costs,
           "recon": recon, "rows": rows, "say": say}, sys.stdout)
