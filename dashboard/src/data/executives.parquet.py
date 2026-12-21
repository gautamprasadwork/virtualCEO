import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select d.day as snapshot_date, d.executive_id, d.executive_name, d.role, d.age,
       d.skill_coo, d.skill_cfo, d.skill_cmo, d.skill_cto, e.daily_salary
from game.executive_days d
left join game.executives e on e.executive_id = d.executive_id and e.role = d.role
 and d.day between e.valid_from and coalesce(e.valid_to, d.day)
""")
