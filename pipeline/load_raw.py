"""Raw loader: data/raw/<YYYY-MM-DD>/* -> DuckDB schema `raw`.

Design
- Raw files are immutable; the collector writes one folder per collection day.
- Every run rebuilds the raw layer from ALL raw folders (full refresh). The data is small
  and this keeps the load idempotent: re-running never duplicates rows.
- Each file is also stored verbatim in raw.file_log (content + sha256), so the
  database alone can reproduce every original CSV/JSON.
- All CSV columns are loaded as text; typing happens in the clean layer (dbt).

Usage: python pipeline/load_raw.py [--raw data/raw] [--db warehouse/virtualceo.duckdb]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

import duckdb

# file name the game/collector uses  ->  readable table name in schema `raw`
CSV_FILES = {
    "account_history.csv": "ledger_entries",
    "income_statement.csv": "income_statement",
    "balance_sheet.csv": "balance_sheet",
    "cashflow_statement.csv": "cash_flow_statement",
    "warehouse.csv": "inventory",
}
JSON_FILES = {
    "past_finances.json": "company_history",
    "executives.json": "executives",
    "company.json": "company_profile",
    "buildings.json": "buildings",
    # public data from simcotools.com, fetched by pipeline/fetch_simcotools.py in the daily build
    "simcotools_company_history.json": "simcotools_company_history",
    "simcotools_company.json": "simcotools_company",
    "simcotools_phases.json": "simcotools_phases",
    "simcotools_realm_days.json": "simcotools_realm_days",
    "simcotools_building_counts.json": "simcotools_building_counts",
    "simcotools_market.json": "simcotools_market",
}
DATE_DIR = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def snake(col: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", col.strip().lower()).strip("_")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw")
    ap.add_argument("--db", default="warehouse/virtualceo.duckdb")
    args = ap.parse_args()

    raw = Path(args.raw)
    days = sorted(p for p in raw.iterdir() if p.is_dir() and DATE_DIR.match(p.name))
    if not days:
        print(f"no raw folders in {raw}", file=sys.stderr)
        return 1

    Path(args.db).parent.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(args.db)
    con.execute("create schema if not exists raw")
    con.execute(
        """create or replace table raw.file_log(
            file_date date, file_name varchar, sha256 varchar,
            bytes bigint, content varchar, primary key(file_date, file_name))"""
    )

    staged: dict[str, list[str]] = {}
    for day in days:
        for f in sorted(day.iterdir()):
            data = f.read_bytes()
            con.execute(
                "insert into raw.file_log values (?,?,?,?,?)",
                [day.name, f.name, hashlib.sha256(data).hexdigest(), len(data),
                 data.decode("utf-8")],
            )
            # the ledger may arrive as several files per day (account_history_<HHMMSS>.csv)
            csv_name = "account_history.csv" if re.match(r"account_history(_\d+)?\.csv$", f.name) else f.name
            if csv_name in CSV_FILES:
                table = CSV_FILES[csv_name]
                rel = con.read_csv(str(f), all_varchar=True, header=True)
                cols = ", ".join(f'"{c}" as {snake(c)}' for c in rel.columns)
                sql = (f"select '{day.name}'::date as _file_date, {cols} "
                       f"from read_csv('{f}', all_varchar=true, header=true)")
                staged.setdefault(table, []).append(sql)
            elif f.name in JSON_FILES:
                table = JSON_FILES[f.name]
                # one row per list element (or one row for an object), kept as JSON text:
                # schema changes never break the load
                sql = (f"select '{day.name}'::date as _file_date, json as payload "
                       f"from read_json_objects('{f}', format='auto')")
                staged.setdefault(table, []).append(sql)

    for table, parts in staged.items():
        con.execute(
            f"create or replace table raw.{table} as "
            + " union all by name ".join(f"({p})" for p in parts)
        )
        n = con.execute(f"select count(*) from raw.{table}").fetchone()[0]
        print(f"raw.{table:<22} {n:>7} rows")

    # files that have not arrived yet (e.g. buildings before collector v0.3.0) still get an
    # empty table, so the models that read them always run
    for table in JSON_FILES.values():
        if table not in staged:
            con.execute(f"create or replace table raw.{table}(_file_date date, payload json)")
            print(f"raw.{table:<22} {0:>7} rows (no files yet)")

    n = con.execute("select count(*) from raw.file_log").fetchone()[0]
    print(f"raw.file_log{'':<13} {n:>7} files from {len(days)} day(s)")
    con.close()
    return 0


def _q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


if __name__ == "__main__":
    sys.exit(main())
