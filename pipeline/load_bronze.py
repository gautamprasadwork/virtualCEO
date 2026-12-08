"""Bronze loader: data/raw/<YYYY-MM-DD>/* -> DuckDB schema `bronze`.

Design
- Raw files are immutable; the collector writes one folder per collection day.
- Every run rebuilds bronze from ALL raw folders (full refresh). The data is small
  and this keeps the load idempotent: re-running never duplicates rows.
- Each file is also stored verbatim in bronze.raw_file (content + sha256), so the
  database alone can reproduce every original CSV/JSON.
- All CSV columns are loaded as text; typing happens in the silver layer (dbt).

Usage: python pipeline/load_bronze.py [--raw data/raw] [--db warehouse/virtualceo.duckdb]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

import duckdb

CSV_FILES = {
    "account_history.csv": "account_history",
    "income_statement.csv": "income_statement",
    "balance_sheet.csv": "balance_sheet",
    "cashflow_statement.csv": "cashflow_statement",
    "warehouse.csv": "warehouse",
}
JSON_FILES = {
    "past_finances.json": "past_finances",
    "executives.json": "executives",
    "company.json": "company",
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
    con.execute("create schema if not exists bronze")
    con.execute(
        """create or replace table bronze.raw_file(
            file_date date, file_name varchar, sha256 varchar,
            bytes bigint, content varchar, primary key(file_date, file_name))"""
    )

    staged: dict[str, list[str]] = {}
    for day in days:
        for f in sorted(day.iterdir()):
            data = f.read_bytes()
            con.execute(
                "insert into bronze.raw_file values (?,?,?,?,?)",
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
                payload = json.loads(data)
                rows = payload if isinstance(payload, list) else [payload]
                # keep JSON as one text column per row: schema changes never break the load
                sql = " union all ".join(
                    f"select '{day.name}'::date as _file_date, "
                    f"{_q(json.dumps(r))}::json as payload" for r in rows
                ) or f"select '{day.name}'::date as _file_date, null::json as payload where false"
                staged.setdefault(table, []).append(sql)

    for table, parts in staged.items():
        con.execute(
            f"create or replace table bronze.{table} as "
            + " union all by name ".join(f"({p})" for p in parts)
        )
        n = con.execute(f"select count(*) from bronze.{table}").fetchone()[0]
        print(f"bronze.{table:<20} {n:>7} rows")

    n = con.execute("select count(*) from bronze.raw_file").fetchone()[0]
    print(f"bronze.raw_file{'':<13} {n:>7} files from {len(days)} day(s)")
    con.close()
    return 0


def _q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


if __name__ == "__main__":
    sys.exit(main())
