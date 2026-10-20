"""Ingest weekly team stats and the schedule from nflverse (via nflreadpy) into raw Parquet files.

Usage:
    uv run python -m nfl_pre_snap.ingest_team_data            # season 2025
    uv run python -m nfl_pre_snap.ingest_team_data --season 2026 --force
Regular season only; columns are saved exactly as returned.
"""

import argparse
import sys
from pathlib import Path

import nflreadpy as nfl
import polars as pl

RAW_DIR = Path("data/raw")


def fetch_team_stats(season: int) -> pl.DataFrame:
    df = nfl.load_team_stats(seasons=season, summary_level="week")
    return df.filter(pl.col("season_type") == "REG")


def fetch_schedule(season: int) -> pl.DataFrame:
    df = nfl.load_schedules(seasons=season)
    return df.filter(pl.col("game_type") == "REG")


DATASETS = {
    "team_stats_week_reg": fetch_team_stats,
    "schedule_reg": fetch_schedule,
}


def ingest_one(name: str, season: int, force: bool) -> None:
    path = RAW_DIR / str(season) / f"{name}_{season}.parquet"
    if path.exists() and not force:
        print(f"{path} exists; skipping download (use --force)")
        return
    df = DATASETS[name](season)
    if df.is_empty():
        raise ValueError(f"{name}: no regular-season rows for {season}")
    path.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(path)
    back = pl.read_parquet(path)  # read-back from disk, no network
    assert back.shape == df.shape and back.columns == df.columns and back.equals(df), "read-back mismatch"
    print(f"{name}: {df.height} rows x {df.width} cols -> {path} (read-back OK)")
    print(f"  weeks {df['week'].min()}-{df['week'].max()}; nulls in {sum(1 for v in df.null_count().row(0) if v)} columns")


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--season", type=int, default=2025)
    p.add_argument("--force", action="store_true", help="re-download even if files exist")
    args = p.parse_args(argv)
    code = 0
    for name in DATASETS:
        try:
            ingest_one(name, args.season, args.force)
        except Exception as e:
            print(f"{name} failed for season {args.season}: {e!r}", file=sys.stderr)
            code = 1
    return code


if __name__ == "__main__":
    sys.exit(main())
