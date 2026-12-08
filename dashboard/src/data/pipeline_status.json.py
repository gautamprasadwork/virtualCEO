# Data-quality status for the dashboard: dbt test results + load metadata.
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
import duckdb
from export import DB

root = os.path.join(os.path.dirname(__file__), "..", "..", "..")
res_path = os.path.join(root, "transform", "target", "run_results.json")
tests = []
if os.path.exists(res_path):
    rr = json.load(open(res_path))
    tests = [{"test": r["unique_id"].split(".")[2], "status": r["status"], "failures": r.get("failures")}
             for r in rr.get("results", []) if r["unique_id"].startswith("test.")]
con = duckdb.connect(DB, read_only=True)
files = con.sql("select count(*), count(distinct file_date), max(file_date)::varchar from bronze.raw_file").fetchall()[0]
ledger = con.sql("select count(*), min(ts)::varchar, max(ts)::varchar from silver.stg_ledger").fetchall()[0]
json.dump({"raw_files": files[0], "collection_days": files[1], "last_collection": files[2],
           "ledger_rows": ledger[0], "ledger_from": ledger[1], "ledger_to": ledger[2],
           "tests": tests}, sys.stdout)
