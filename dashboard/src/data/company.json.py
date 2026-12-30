# Everything the company page needs, in one JSON: headline figures, business lines, leadership,
# buildings (with their fixed numbers), the story so far, monthly results, partners and the books.
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
import duckdb
from export import DB

con = duckdb.connect(DB, read_only=True)
q = lambda sql: [dict(zip([c[0] for c in r.description], row)) for r in [con.execute(sql)] for row in r.fetchall()]
one = lambda sql: (q(sql) or [{}])[0]

def clean(v):
    if v is None: return None
    if hasattr(v, "isoformat"): return v.isoformat()
    try: return float(v) if not isinstance(v, (int, str, bool, list, dict)) else v
    except Exception: return str(v)
def tidy(o):
    if isinstance(o, list): return [tidy(x) for x in o]
    if isinstance(o, dict): return {k: tidy(v) for k, v in o.items()}
    return clean(o)

closed = "(select * from game.company_profile where not is_open_day and company_value is not null)"
first = one(f"select * from {closed} order by day limit 1")
last = one(f"select * from {closed} order by day desc limit 1")
latest = one("select * from game.company_profile order by day desc limit 1")          # includes today's snapshot
last30 = f"(select max(day) - 29 from {closed})"

# business lines: what was sold, where — store sales by the building that sells them, wholesale by product family
lines = q(f"""
with s as (
  select t.*, p.sold_in from game.trade t left join game.products p using (product_id)
  where t.movement_type = 'trade' and t.direction = 'sell' and t.day >= {last30}
)
select case when channel = 'store' then 'Retail (' || coalesce(sold_in, 'stores') || ')'
            when sold_in = 'Sales offices' then 'Aerospace wholesale'
            when sold_in in ('Xmas market', 'Halloween market', 'Beach market', 'Spring market') then 'Seasonal goods wholesale'
            else 'Other wholesale' end as line,
       count(*) as deals, sum(amount) as revenue, sum(profit) as profit
from s group by 1 order by revenue desc""")

leaders = q("""select employee_name, role, daily_salary, age, skill_coo, skill_cfo, skill_cmo, skill_cto, in_role_since
               from game.employees where day = (select max(day) from game.employees) order by role""")

# fixed building numbers: type code + build order (lowest building id first), same scheme as the in-game panel
buildings = q("""
with ever as (   -- every building ever seen, numbered per type in build order; numbers are never reused
  select distinct building_id, building_type_name from game.buildings),
numbered as (
  select building_id, building_type_name,
         upper(case building_type_name when 'Sales offices' then 'SO' when 'Restaurant' then 'RS' when 'Mine' then 'MN'
              when 'Launch pad' then 'LP' when 'Xmas market' then 'XM' when 'Hangar' then 'HG' else left(building_type_name, 2) end)
         || '-' || lpad((row_number() over (partition by building_type_name order by building_id))::varchar, 2, '0') as no
  from (select distinct building_id, building_type_name from ever))
select n.no, b.building_type_name as type, b.building_category as category, b.level, b.is_busy, b.busy_with
from game.buildings b join numbered n using (building_id)
where b.day = (select max(day) from game.buildings) order by n.no""")

story = []
def add(day, title, text, kind="info"):
    if day: story.append({"day": clean(day), "title": title, "text": text, "kind": kind})
add(first.get("day"), "First day on record", f"Value ${first.get('company_value'):,.0f} · rank #{first.get('rank'):,}" if first else "", "start")
for r in q("""select day, level, lag(level) over (order by day) as prev from game.company_profile where level is not null"""):
    if r["prev"] is not None and r["level"] > r["prev"]: add(r["day"], f"Reached level {r['level']}", "", "level")
for r in q(f"""
with s as (select t.day, case when t.channel = 'store' then 'Retail (' || coalesce(p.sold_in, 'stores') || ')'
                              when p.sold_in = 'Sales offices' then 'Aerospace wholesale'
                              when p.sold_in in ('Xmas market', 'Halloween market', 'Beach market', 'Spring market') then 'Seasonal goods wholesale'
                              else 'Other wholesale' end as line
           from game.trade t left join game.products p using (product_id) where t.direction = 'sell' and t.movement_type = 'trade')
select line, min(day) as day from s group by 1 having min(day) > (select min(day) from game.company_profile) order by 2"""):
    add(r["day"], r["line"], "New business line", "line")
for m in [1e6, 1e7, 2.5e7, 5e7, 1e8, 2.5e8, 1e9]:
    r = one(f"select min(day) as day from {closed} where company_value >= {m}")
    if r.get("day") and first.get("company_value", 0) < m: add(r["day"], f"Value passed ${m/1e6:g}M", "", "value")
best = one(f"select day, rank from {closed} order by rank limit 1")
if best: add(best["day"], f"Best rank #{best['rank']:,}", "", "rank")
story.sort(key=lambda s: s["day"])

monthly = q(f"""select strftime(day, '%Y-%m') as month, sum(sales) as sales, sum(net_income) as net_income,
                       arg_max(company_value, day) filter (where company_value is not null) as company_value, arg_max(company_rank, day) filter (where company_rank is not null) as rank
                from reporting.daily_kpis group by 1 order by 1""")
daily = q(f"select day, company_value, rank from {closed} order by day")

partners = q(f"""
select direction, partner_name, count(*) as deals, sum(amount) as amount from game.trade
where movement_type = 'trade' and channel = 'contract' and partner_name is not null and day >= {last30}
group by direction, partner_name qualify row_number() over (partition by direction order by sum(amount) desc) <= 5 order by direction, amount desc""")

recon = one("select count(*) as days, count(*) filter (where abs(coalesce(diff_total, 0)) < 1) as ok from reporting.reconciliation_checks where has_ledger")
status = one("select count(distinct file_date) as collection_days, max(file_date) as last_collection from raw.file_log")

json.dump(tidy({"first": first, "last": last, "latest": latest, "lines": lines, "leaders": leaders,
                "buildings": buildings, "story": story, "monthly": monthly, "daily": daily,
                "partners": partners, "recon": recon, "status": status}), sys.stdout)
