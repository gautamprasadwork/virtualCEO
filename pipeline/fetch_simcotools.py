"""Fetch public market and realm data from the simcotools API (https://simcotools.com/docs).

What it fetches (realm 0, company from game.companies / --company):
  simcotools_company_history.json  daily value, rank, workers, bonds sold (replaces the game's past-finances)
  simcotools_company.json          current level, rating, admin overhead, buildings (replaces admin-overhead)
  simcotools_phases.json           economy phase periods
  simcotools_realm_days.json       one row per realm day: active companies, total value, phase
  simcotools_building_counts.json  how many of each building type exist in the realm today
  simcotools_market.json           daily open/high/low/close/volume/VWAP for every product+quality you trade or hold

Polite use: about one request every 0.6 s (the API allows 2/s), incremental (only days not stored yet),
one run a day. Files go to data/raw/<today>/ and are committed by the daily build, like the collector's.

Usage: python pipeline/fetch_simcotools.py --db warehouse/virtualceo.duckdb [--raw data/raw]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
import urllib.request
from pathlib import Path

import duckdb

API = "https://api.simcotools.com/v1/realms/0"
UA = "virtualCEO/1.0 (+https://github.com/gautamprasadwork/virtualCEO)"
FIRST_DAY = dt.date(2026, 11, 16)
_last = 0.0


def get(path: str) -> dict:
    global _last
    wait = 0.6 - (time.time() - _last)
    if wait > 0:
        time.sleep(wait)
    req = urllib.request.Request(API + path, headers={"User-Agent": UA, "Accept": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                _last = time.time()
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            _last = time.time()
            code = getattr(e, "code", None)
            if attempt == 2 or (code is not None and 400 <= code < 500 and code != 429):
                raise
            print(f"  retry {path}: {e}", file=sys.stderr)
            time.sleep(3 * (attempt + 1))
    return {}


def q(con, sql: str):
    try:
        return con.execute(sql).fetchall()
    except duckdb.Error:
        return []


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default="warehouse/virtualceo.duckdb")
    ap.add_argument("--raw", default="data/raw")
    ap.add_argument("--company", type=int, default=None)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    con = duckdb.connect(args.db, read_only=True)
    company = args.company or (q(con, "select max(company_id) from game.companies where is_me") or [[None]])[0][0] \
        or (q(con, "select max(company_id) from clean.company_profile") or [[None]])[0][0]
    if not company:
        print("no company id found; pass --company", file=sys.stderr)
        return 1
    # every product+quality you traded or held (exchange buys carry no quality, so they add none)
    pairs = q(con, """
        select distinct product_id, quality from game.transactions where product_id is not null and quality is not null
        union select distinct product_id, quality from game.stock_days where product_id is not null
        order by 1, 2""")
    last_market = dict(((p, ql), d) for p, ql, d in q(con, """
        select (payload->>'product_id')::int, (payload->>'quality')::int, max((payload->>'day')::date)
        from raw.simcotools_market group by 1, 2"""))
    last_hist = (q(con, "select max((payload->>'day')::date) from raw.simcotools_company_history") or [[None]])[0][0]
    last_realm = (q(con, "select max((payload->>'day')::date) from raw.simcotools_realm_days") or [[None]])[0][0]
    con.close()

    today = dt.datetime.now(dt.timezone.utc).date()
    out = Path(args.raw) / today.isoformat()
    # once a day is enough: skip if today's files were fetched after the game day closed (~01:10 UTC)
    done = out / "simcotools_company.json"
    if done.exists() and not args.force:
        rows = json.loads(done.read_text() or "[]")
        if rows and rows[0].get("fetched_at", "")[11:13] >= "02":
            print(f"already fetched today ({rows[0]['fetched_at']}); use --force to fetch again")
            return 0
    out.mkdir(parents=True, exist_ok=True)
    fetched_at = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    files: dict[str, list] = {}

    # company history: all days are returned in one request; keep the ones not stored yet (+2 days overlap)
    since = (last_hist - dt.timedelta(days=2)) if last_hist else FIRST_DAY
    h = get(f"/companies/{company}/history")
    files["simcotools_company_history.json"] = [{
        "day": r["date"][:10], "company_id": company, "value": r["value"], "rank": r["rank"],
        "eva_rank": r.get("evaRank"), "buildings_value": r.get("buildingsValue"),
        "patents_value": r.get("patentsValue"), "workers": r.get("workers"), "bonds_sold": r.get("bondsSold"),
        "fetched_at": fetched_at,
    } for r in h.get("history", []) if r["date"][:10] >= since.isoformat()]

    c = get(f"/companies/{company}").get("company", {})
    files["simcotools_company.json"] = [{
        "day": today.isoformat(), "company_id": company, "name": c.get("name"), "level": c.get("level"),
        "rating": c.get("rating"), "value": c.get("value"), "rank": c.get("rank"),
        "admin_overhead": c.get("administrationOverhead"), "workers": c.get("workers"),
        "total_buildings": c.get("totalBuildings"), "buildings": c.get("buildings"), "fetched_at": fetched_at,
    }] if c else []

    ph = get("/phases")
    files["simcotools_phases.json"] = [{
        "phase": r["phase"], "starts_at": r["start"], "ends_at": r["end"], "fetched_at": fetched_at,
    } for r in ph.get("ranges", [])]

    since = (last_realm - dt.timedelta(days=2)) if last_realm else FIRST_DAY
    s = get(f"/summaries?since_date={since.isoformat()}&page_size=100")
    files["simcotools_realm_days.json"] = [{
        "day": r["date"][:10], "active_companies": r.get("activeCompanies"), "companies_value": r.get("companiesValue"),
        "total_buildings": r.get("totalBuildings"), "bonds_sold": r.get("bondsSold"), "phase": r.get("phase"),
        "completed": r.get("completed"), "fetched_at": fetched_at,
    } for r in s.get("summaries", [])]

    b = get("/stats/buildings?page_size=100")
    files["simcotools_building_counts.json"] = [{
        "day": today.isoformat(), "building_type_id": int(r["id"]), "building_name": r["name"],
        "count": r.get("count"), "share": r.get("proportion"), "fetched_at": fetched_at,
    } for r in b.get("buildings", [])]

    market = []
    for p, ql in pairs:
        start = last_market.get((p, ql))
        start = (start - dt.timedelta(days=2)) if start else FIRST_DAY
        ms = int(dt.datetime.combine(start, dt.time(), dt.timezone.utc).timestamp() * 1000)
        try:
            cs = get(f"/market/resources/{p}/{ql}/candlesticks?granularity=1d&start={ms}").get("candlesticks", [])
        except Exception as e:  # noqa: BLE001  (a product that is not traded on the exchange)
            print(f"  skip {p} q{ql}: {e}", file=sys.stderr)
            continue
        market += [{
            "day": r["date"][:10], "product_id": p, "quality": ql, "open": r.get("open"), "high": r.get("high"),
            "low": r.get("low"), "close": r.get("close"), "volume": r.get("volume"), "vwap": r.get("vwap"),
            "fetched_at": fetched_at,
        } for r in cs]
    files["simcotools_market.json"] = market

    for name, rows in files.items():
        (out / name).write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
        print(f"{name:<36} {len(rows):>6} rows")
    print(f"{len(pairs)} product/quality pairs, files in {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
