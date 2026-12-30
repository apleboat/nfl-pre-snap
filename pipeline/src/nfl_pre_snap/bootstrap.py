"""Populate an empty catalog once. Resume after the last committed dataset."""

import sys
from concurrent.futures import ThreadPoolExecutor
from time import monotonic, sleep

from nflreadpy.utils_date import get_current_season
from psycopg import sql

from . import engine_cache
from .catalog import download, jobs
from .load_catalog import connect, prepare, publish, record_import


def fetch(job, force=False):
    path, _ = job
    if path.is_file() and not force:
        return
    for attempt in range(3):
        if download(job, force):
            return
        if attempt < 2:
            print(f"Retrying {path} in {2 ** attempt}s", flush=True)
            sleep(2 ** attempt)
    raise RuntimeError(f"{path}: download failed after 3 attempts")


def import_one(db, name, sources):
    # The loader shares this lock with manual refreshes. Check again under lock.
    with db.transaction(), db.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(7241026)")
        cur.execute("SELECT row_count FROM public.catalog_imports WHERE dataset=%s", (name,))
        if cur.fetchone():
            print(f"Skipping {name}: already imported")
            return
        table = sql.Identifier("nfl", name)
        cur.execute(sql.SQL("SELECT EXISTS (SELECT FROM {})").format(table))
        if cur.fetchone()[0]:
            raise RuntimeError("Existing rows without an import record. Verify the existing "
                               "catalog or run scripts/refresh-data.sh --all before retrying.")
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(fetch, sources))
        paths = [path for path, _ in sources]
        # Catalog order loads referenced tables first. Check each COPY promptly.
        cur.execute("SET CONSTRAINTS ALL IMMEDIATE")
        publish(cur, *prepare(cur, name, paths))
        count = record_import(cur, name, "bootstrap")
    print(f"Committed {name}: {count:,} rows")


def main():
    start = monotonic()
    name = "database connection"
    try:
        datasets = {}
        for path, load in jobs(get_current_season()):
            datasets.setdefault(path.parent.name, []).append((path, load))
        with connect() as db:
            for name, sources in datasets.items():
                import_one(db, name, sources)
    except Exception as exc:
        print(f"Catalog import failed at {name}: {exc}. Fix the cause and rerun "
              "docker compose up to resume.", file=sys.stderr)
        return 1
    print(f"Catalog ready: {len(datasets)} datasets in {monotonic() - start:.1f}s")
    engine_cache.clear()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
