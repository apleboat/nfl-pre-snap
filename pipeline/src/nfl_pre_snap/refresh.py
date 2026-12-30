"""Download the latest nflverse files and publish them in one transaction."""

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from time import monotonic

import polars as pl
from nflreadpy.utils_date import get_current_season
from psycopg import sql

from . import engine_cache
from .bootstrap import fetch
from .catalog import ANNUAL, jobs
from .load_catalog import connect, prepare, publish, record_import


def select(season, current):
    """Group files by dataset. A season also needs the shared files, such as players and schedules."""
    datasets = {}
    for path, load in jobs(current):
        if season is None or path.stem in ("all", str(season)):
            datasets.setdefault(path.parent.name, []).append((path, load))
    return datasets


def count_rows(cur, name, season):
    query, params = sql.SQL("SELECT count(*) FROM {}").format(sql.Identifier("nfl", name)), ()
    if season is not None and name in ANNUAL:
        query, params = query + sql.SQL(" WHERE source_season = %s"), (season,)
    return cur.execute(query, params).fetchone()[0]


def attempt(item):
    name, job = item
    try:
        fetch(job, force=True)
    except RuntimeError as exc:
        return name, exc


def refresh(db, datasets, season=None, dry_run=False):
    # A session lock also covers the downloads. Closing the connection releases it.
    db.autocommit = True
    if not db.execute("SELECT pg_try_advisory_lock(7241026)").fetchone()[0]:
        raise RuntimeError("another import or refresh is already running")
    if season is not None:
        imported = {row[0] for row in db.execute("SELECT dataset FROM public.catalog_imports")}
        if missing := sorted(set(datasets) - imported):
            raise RuntimeError(f"the first import has not finished for {', '.join(missing)}. "
                               "Run docker compose up first")

    with ThreadPoolExecutor(max_workers=4) as pool:
        failures = list(filter(None, pool.map(
            attempt, [(name, job) for name, files in datasets.items() for job in files])))
    for name, error in failures:
        # In Week 1 some feeds publish days after others. Never skip a season that already has rows.
        if season is None or name not in ANNUAL or count_rows(db, name, season):
            raise error
        print(f"Skipping {name}: no {season} file yet")
    skipped = {name for name, _ in failures}
    datasets = {name: files for name, files in datasets.items() if name not in skipped}

    results = []
    # API readers keep seeing the old rows until this block commits.
    with db.transaction(force_rollback=dry_run), db.cursor() as cur:
        plans = [prepare(cur, name, [path for path, _ in files],
                         partial=season is not None and name in ANNUAL)
                 for name, files in datasets.items()]
        for plan in plans:
            name, frames = plan[:2]
            source = sum(frame.select(pl.len()).collect().item() for frame in frames)
            written = publish(cur, *plan)
            kept = count_rows(cur, name, season) - source
            results.append((name, source, written, kept, record_import(cur, name, "refresh")))
        # Check links between tables now. A dry run never reaches the check at commit.
        cur.execute("SET CONSTRAINTS ALL IMMEDIATE")
    return results


def main(argv=None):
    current = get_current_season()
    parser = argparse.ArgumentParser(prog="scripts/refresh-data.sh", description=__doc__)
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--season", type=int, default=current, metavar="YEAR",
                       help=f"season to refresh (default: {current})")
    scope.add_argument("--all", action="store_true", help="refresh every season")
    parser.add_argument("--dry-run", action="store_true",
                        help="download and load everything, then roll the database back")
    args = parser.parse_args(argv)
    if not 1920 <= args.season <= current:
        parser.error(f"--season must be between 1920 and {current}")

    season = None if args.all else args.season
    label = "all seasons" if args.all else f"season {season}"
    print(f"Refreshing {label}{' (dry run)' if args.dry_run else ''}", flush=True)
    start = monotonic()
    try:
        with connect() as db:
            results = refresh(db, select(season, current), season, args.dry_run)
    except Exception as exc:
        print(f"Refresh failed: {exc}\nThe database was not changed.", file=sys.stderr)
        return 1

    print(f"\n{'dataset':<16}{'in source':>12}{'written':>12}{'kept':>8}{'table total':>14}")
    for name, *counts in results:
        print("{:<16}{:>12,}{:>12,}{:>8,}{:>14,}".format(name, *counts))
    print("written: new or changed rows, or the whole file for tables without a key. "
          "kept: older rows no longer in the source.")
    outcome = "Dry run passed, nothing saved" if args.dry_run else "Refresh committed"
    print(f"{outcome}: {label}, {len(results)} datasets, "
          f"{sum(row[2] for row in results):,} rows written in {monotonic() - start:.1f}s")
    if not args.dry_run:
        engine_cache.clear()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
