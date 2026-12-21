import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- how many of each building exist in the realm (latest fetch, simcotools.com) and how many are yours
with last as (select max(day) d from game.building_counts),
mine as (
  select (b->>'kind')::int as building_type_id, count(*) as yours
  from clean.simcotools_company s, unnest(from_json(s.buildings, '["json"]')) t(b)
  where s.day = (select max(day) from clean.simcotools_company) group by 1)
select k.day, k.building_type_id, coalesce(bt.building_type_name, k.building_name) as building_name,
       k.buildings_in_realm, k.share, coalesce(m.yours, 0) as yours
from game.building_counts k
left join game.building_types bt using (building_type_id)
left join mine m using (building_type_id)
where k.day = (select d from last)
order by k.buildings_in_realm desc
""")
