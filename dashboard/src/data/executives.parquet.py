import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select day as snapshot_date, employee_id as executive_id, employee_name as executive_name, role, age,
       skill_coo, skill_cfo, skill_cmo, skill_cto, daily_salary
from game.employees
""")
