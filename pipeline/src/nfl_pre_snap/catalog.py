"""Download full nflverse tables into resumable Parquet snapshots."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import nflreadpy as nfl
import polars as pl
from nflreadpy.utils_date import get_current_season

# nflreadpy otherwise keeps every download in memory, about 7 GB over the full catalog.
nfl.config.update_config(cache_mode="off")

ROOT = Path("data/catalog")
GLOBAL = {
    "players": nfl.load_players,
    "teams": nfl.load_teams,
    "schedules": nfl.load_schedules,
    "officials": nfl.load_officials,
    "draft": nfl.load_draft_picks,
    "combine": nfl.load_combine,
    "contracts": nfl.load_contracts,
    "trades": nfl.load_trades,
    **{f"ngs_{kind}": partial(nfl.load_nextgen_stats, True, kind)
       for kind in ("passing", "rushing", "receiving")},
}
ANNUAL = {
    "player_week": (1999, nfl.load_player_stats),
    "team_week": (1999, nfl.load_team_stats),
    "snaps": (2013, nfl.load_snap_counts),
    "injuries": (2009, nfl.load_injuries),
    "depth_charts": (2001, nfl.load_depth_charts),
    **{f"pfr_{kind}": (2018, partial(nfl.load_pfr_advstats, stat_type=kind))
       for kind in ("pass", "rush", "rec", "def")},
    "weekly_rosters": (2002, nfl.load_rosters_weekly),
    "plays": (1999, nfl.load_pbp),
    "participation": (2016, nfl.load_participation),
    "charting": (2022, nfl.load_ftn_charting),
    "opportunity": (2006, nfl.load_ff_opportunity),
    "rosters": (1920, nfl.load_rosters),
}


def jobs(end):
    for name, load in GLOBAL.items():
        yield ROOT / name / "all.parquet", load
    for name, (start, load) in ANNUAL.items():
        last = min(end, get_current_season(roster=True) - 1) if name == "participation" else end
        for year in range(last, start - 1, -1):
            yield ROOT / name / f"{year}.parquet", partial(load, year)


def download(job, force=False):
    path, load = job
    try:
        if path.exists() and not force:
            return True
        frame = load()
        if frame.is_empty():
            raise ValueError("empty response")
        if path.stem.isdigit() and "season" in frame.columns:
            if frame["season"].cast(pl.Int32).unique().to_list() != [int(path.stem)]:
                raise ValueError("unexpected season")
        path.parent.mkdir(parents=True, exist_ok=True)
        temp = path.with_suffix(".tmp")
        frame.write_parquet(temp)
        if not pl.read_parquet(temp).equals(frame):
            raise ValueError("read-back mismatch")
        temp.replace(path)
        print(path, frame.shape, flush=True)
        return True
    except Exception as exc:
        print("FAILED", path, str(exc)[:180], flush=True)
        return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="refresh existing files")
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(partial(download, force=args.force), jobs(get_current_season())))
    print(f"{sum(results)}/{len(results)} snapshots available")
    return int(not all(results))


if __name__ == "__main__":
    raise SystemExit(main())
