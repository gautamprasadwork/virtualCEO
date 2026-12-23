import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select transaction_id, time as ts, day as report_day, building_name, level as building_level, description
from work.building_upgrades
""")
