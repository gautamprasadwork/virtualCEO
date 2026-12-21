"""Fetch public company and realm data from the simcotools API (https://simcotools.com/docs).

Five requests, once a day (the API allows 2 per second; we wait 0.6 s between them):
  simcotools_company_history.json  daily value, rank, workers, bonds sold  (replaces the game's past-finances)
  simcotools_company.json          today's level, rating, admin overhead and building list
                                   (replaces the game's admin-overhead; fills the building list every day)
  simcotools_phases.json           economy phase periods (to know the phase of the day that is still open)
  simcotools_realm_days.json       one row per realm day: active companies, total value, buildings, phase
  simcotools_building_counts.json  how many of each building type exist in the realm today

Only days not saved yet are written (plus 2 days of overlap; the newest copy wins downstream).
Files go to data/raw/<today UTC>/ and are committed by the daily build, like the collector's.

Usage: python pipeline/fetch_simcotools.py [--raw data/raw] [--company 5995885] [--force]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
import urllib.request
from pathlib import Path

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


def last_saved_day(raw: Path, name: str, skip: Path) -> dt.date | None:
    """Newest 'day' in any saved copy of this file from earlier folders (the files are small)."""
    best = None
    for f in raw.glob(f"*/{name}"):
        if f.parent == skip:
            continue
        for r in json.loads(f.read_text() or "[]"):
            d = dt.date.fromisoformat(r["day"])
            best = d if best is None or d > best else best
    return best


def company_id(raw: Path) -> int | None:
    """Your company id, from the newest collector file."""
    for f in sorted(raw.glob("*/company.json"), reverse=True):
        cid = json.loads(f.read_text()).get("company_id")
        if cid:
            return int(cid)
    return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw")
    ap.add_argument("--company", type=int, default=None)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    raw = Path(args.raw)

    company = args.company or company_id(raw)
    if not company:
        print("no company id found in data/raw/*/company.json; pass --company", file=sys.stderr)
        return 1

    now = dt.datetime.now(dt.timezone.utc)
    today = now.date()
    out = raw / today.isoformat()
    # once a day is enough: skip if today's files were fetched after the game day closed (~01:10 UTC)
    done = out / "simcotools_company.json"
    if done.exists() and not args.force:
        rows = json.loads(done.read_text() or "[]")
        if rows and rows[0].get("fetched_at", "")[11:13] >= "02":
            print(f"already fetched today ({rows[0]['fetched_at']}); use --force to fetch again")
            return 0

    fetched_at = now.isoformat(timespec="seconds")
    files: dict[str, list] = {}

    last = last_saved_day(raw, "simcotools_company_history.json", out)
    since = (last - dt.timedelta(days=2)) if last else FIRST_DAY
    h = get(f"/companies/{company}/history")
    files["simcotools_company_history.json"] = [{
        "day": r["date"][:10], "company_id": company, "value": r.get("value"), "rank": r.get("rank"),
        "eva_rank": r.get("evaRank"), "buildings_value": r.get("buildingsValue"),
        "workers": r.get("workers"), "bonds_sold": r.get("bondsSold"), "fetched_at": fetched_at,
    } for r in h.get("history", []) if r["date"][:10] >= since.isoformat()]

    c = get(f"/companies/{company}").get("company", {})
    files["simcotools_company.json"] = [{
        "day": today.isoformat(), "company_id": company, "level": c.get("level"), "rating": c.get("rating"),
        "admin_overhead": c.get("administrationOverhead"), "workers": c.get("workers"),
        "buildings": c.get("buildings"), "fetched_at": fetched_at,
    }] if c else []

    ph = get("/phases")
    files["simcotools_phases.json"] = [{
        "phase": r["phase"], "starts_at": r["start"], "ends_at": r["end"], "fetched_at": fetched_at,
    } for r in ph.get("ranges", []) if r["end"][:10] >= FIRST_DAY.isoformat()]

    last = last_saved_day(raw, "simcotools_realm_days.json", out)
    since = (last - dt.timedelta(days=2)) if last else FIRST_DAY
    s = get(f"/summaries?since_date={since.isoformat()}&page_size=100")
    files["simcotools_realm_days.json"] = [{
        "day": r["date"][:10], "active_companies": r.get("activeCompanies"), "companies_value": r.get("companiesValue"),
        "total_buildings": r.get("totalBuildings"), "phase": r.get("phase"), "fetched_at": fetched_at,
    } for r in s.get("summaries", [])]

    b = get("/stats/buildings?page_size=100")
    files["simcotools_building_counts.json"] = [{
        "day": today.isoformat(), "building_type_id": int(r["id"]), "count": r.get("count"), "fetched_at": fetched_at,
    } for r in b.get("buildings", [])]

    out.mkdir(parents=True, exist_ok=True)
    for name, rows in files.items():
        # a second run on the same day keeps the rows it does not replace
        old = json.loads((out / name).read_text() or "[]") if (out / name).exists() else []
        key = lambda r: (r.get("day"), r.get("building_type_id"), r.get("starts_at"))  # noqa: E731
        new_keys = {key(r) for r in rows}
        rows = [r for r in old if key(r) not in new_keys] + rows
        (out / name).write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
        print(f"{name:<36} {len(rows):>5} rows")
    print(f"5 requests, files in {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
