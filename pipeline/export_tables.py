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

SCHEMAS = ["game", "reporting", "clean", "lookup"]   # game first: the public model. raw keeps whole file text; use the .duckdb download for it
ADVANCED = {"clean", "lookup"}
# Reading order for the public model (reference -> events -> state); anything else follows alphabetically.
ORDER = ["companies", "products", "product_inputs", "building_types", "calendar", "transactions", "production_runs", "expenses",
         "bonds", "bond_payments", "building_upgrades", "money_movements", "company_days", "stock_days",
         "executives", "executive_days", "buildings",
         "market_days", "economy_phases", "realm_days", "building_counts"]
# Columns that mean the same everywhere get the same description when a table does not set its own.
COMMON = {
    "transaction_id": "The game's ledger id.", "time": "When it happened (exact timestamp).",
    "day": "Game day (a day closes about 02:10 Warsaw time).", "partner_id": "Company on the other side; joins companies.company_id.",
    "partner_name": "Name of the company on the other side.", "holder_id": "Bond holder; joins companies.company_id.",
    "holder_name": "Name of the bond holder.", "product_id": "Product; joins products.product_id.",
    "product_name": "Product name.", "quality": "Quality level.", "quantity": "Units.", "unit_price": "Price per unit.",
    "amount": "Money, always positive (see direction).", "direction": "buy/sell for trades, in/out otherwise.",
    "interest_rate_pct_per_day": "Bond interest in % per day.", "building_name": "Building name as shown in the game.",
    "building_type_id": "Kind of building; joins building_types.building_type_id.", "description": "The game's own text.",
    "executive_id": "Executive; joins executives.executive_id.", "executive_name": "Executive's name.", "role": "Role.",
}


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
    rank = {t: i for i, t in enumerate(ORDER)}
    tables.sort(key=lambda st: (SCHEMAS.index(st[0]), rank.get(st[1], 99) if st[0] == "game" else 0, st[1]))
    manifest = []
    for schema, table in tables:
        full = f"{schema}.{table}"
        file = f"{full}.parquet"
        con.sql(f'copy (select * from "{schema}"."{table}") to \'{os.path.join(a.out, file)}\' (format parquet, compression zstd)')
        cols = con.sql(f"""select column_name, data_type from information_schema.columns
                           where table_schema = '{schema}' and table_name = '{table}' order by ordinal_position""").fetchall()
        rows = con.sql(f'select count(*) from "{schema}"."{table}"').fetchall()[0][0]
        tdesc, cdesc = docs.get(full, ("", {}))
        sample = con.sql(f'select * from "{schema}"."{table}" limit 3').fetchall()
        manifest.append({"schema": schema, "table": table, "file": file, "rows": rows, "description": tdesc,
                         "advanced": schema in ADVANCED,
                         "columns": [{"name": c, "type": t, "description": cdesc.get(c) or (COMMON.get(c, "") if schema == "game" else "")} for c, t in cols],
                         "sample": [[None if v is None else (v if isinstance(v, (int, float, bool)) else str(v)) for v in r] for r in sample]})
    json.dump({"tables": manifest}, open(os.path.join(a.out, "tables.json"), "w"), indent=1)
    print(f"exported {len(manifest)} tables to {a.out}")


if __name__ == "__main__":
    main()
