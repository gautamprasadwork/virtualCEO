"""Export every published table as Parquet plus a manifest, for the site's
in-browser SQL console (DuckDB-WASM reads these files over HTTP).

    python pipeline/export_tables.py --db warehouse/virtualceo.duckdb --out dashboard/dist/download/tables

Parquet is used instead of the .duckdb file because it does not depend on the
DuckDB version that wrote it, and the browser only downloads the columns and
row groups a query needs.
"""
import argparse
import json
import os

import duckdb

SCHEMAS = ["clean", "core", "reporting", "lookup"]   # raw keeps whole file text; use the .duckdb download for it


def descriptions(manifest_path):
    """{'schema.table': (table description, {column: description})} from dbt's manifest."""
    out = {}
    if not os.path.exists(manifest_path):
        return out
    m = json.load(open(manifest_path))
    for node in list(m.get("nodes", {}).values()):
        if node.get("resource_type") not in ("model", "seed"):
            continue
        name = node.get("alias") or node["name"]
        out[f'{node["schema"]}.{name}'] = (node.get("description", ""),
                                           {c: v.get("description", "") for c, v in node.get("columns", {}).items()})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default="warehouse/virtualceo.duckdb")
    ap.add_argument("--out", default="dashboard/dist/download/tables")
    ap.add_argument("--manifest", default="transform/target/manifest.json")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    con = duckdb.connect(a.db, read_only=True)
    docs = descriptions(a.manifest)
    tables = con.sql(f"""
        select table_schema, table_name from information_schema.tables
        where table_schema in ({", ".join(f"'{s}'" for s in SCHEMAS)})
        order by array_position([{", ".join(f"'{s}'" for s in SCHEMAS)}], table_schema), table_name
    """).fetchall()
    manifest = []
    for schema, table in tables:
        full = f"{schema}.{table}"
        file = f"{full}.parquet"
        con.sql(f'copy (select * from "{schema}"."{table}") to \'{os.path.join(a.out, file)}\' (format parquet, compression zstd)')
        cols = con.sql(f"""select column_name, data_type from information_schema.columns
                           where table_schema = '{schema}' and table_name = '{table}' order by ordinal_position""").fetchall()
        rows = con.sql(f'select count(*) from "{schema}"."{table}"').fetchall()[0][0]
        tdesc, cdesc = docs.get(full, ("", {}))
        manifest.append({"schema": schema, "table": table, "file": file, "rows": rows, "description": tdesc,
                         "columns": [{"name": c, "type": t, "description": cdesc.get(c, "")} for c, t in cols]})
    json.dump({"tables": manifest}, open(os.path.join(a.out, "tables.json"), "w"), indent=1)
    print(f"exported {len(manifest)} tables to {a.out}")


if __name__ == "__main__":
    main()
