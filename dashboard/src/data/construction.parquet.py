import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select transaction_id, ts, report_day, building_name, building_level, -cost as cost, description
from core.construction_jobs
""")
