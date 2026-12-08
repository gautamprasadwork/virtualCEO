"""Shared helper for Observable data loaders: run a query on the warehouse and
write it to stdout as Parquet. Integers -> double and dates -> 'YYYY-MM-DD'
so the browser never deals with BigInt or timezone shifts."""
import os
import sys
import tempfile

import duckdb

DB = os.environ.get("VCEO_DB", os.path.join(os.path.dirname(__file__), "..", "..", "warehouse", "virtualceo.duckdb"))


def emit(query: str) -> None:
    con = duckdb.connect(DB, read_only=True)
    rel = con.sql(query)
    cols = []
    for name, typ in zip(rel.columns, rel.types):
        t = str(typ).upper()
        q = f'"{name}"'
        if t in ("BIGINT", "HUGEINT", "INTEGER", "SMALLINT", "TINYINT", "UBIGINT", "UINTEGER") or t.startswith("DECIMAL"):
            cols.append(f"{q}::double as {q}")
        elif t == "DATE":
            cols.append(f"strftime({q}, '%Y-%m-%d') as {q}")
        elif t.startswith("TIMESTAMP"):
            cols.append(f"strftime({q}::timestamp, '%Y-%m-%d %H:%M') as {q}")
        elif t == "JSON":
            cols.append(f"{q}::varchar as {q}")
        else:
            cols.append(q)
    with tempfile.TemporaryDirectory() as d:
        out = os.path.join(d, "out.parquet")
        con.sql(f"copy (select {', '.join(cols)} from ({query})) to '{out}' (format parquet)")
        sys.stdout.buffer.write(open(out, "rb").read())
