import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- the realm each day (simcotools.com) next to your rank and workers
select r.day as report_day, r.active_companies, r.companies_value, r.total_buildings, r.economy_phase,
       c.rank as company_rank, c.company_value, c.workers
from game.realm_days r left join game.company_days c using (day)
order by r.day
""")
