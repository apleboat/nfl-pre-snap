"""Ingest play-by-play, snap counts and the player id map from nflverse (via nflreadpy).

Usage:
    uv run python -m nfl_pre_snap.ingest_plays_snaps            # season 2025
    uv run python -m nfl_pre_snap.ingest_plays_snaps --season 2026 --force
Regular season only; columns are saved exactly as returned.
The id map (data/raw/players.parquet) links pfr_id (snap counts) to gsis_id (player stats, play-by-play).
"""

import argparse
import sys
from pathlib import Path

import nflreadpy as nfl
import polars as pl

RAW_DIR = Path("data/raw")


def fetch_pbp(season: int) -> pl.DataFrame:
    return nfl.load_pbp(seasons=season).filter(pl.col("season_type") == "REG")


def fetch_snap_counts(season: int) -> pl.DataFrame:
    return nfl.load_snap_counts(seasons=season).filter(pl.col("game_type") == "REG")


def fetch_players(_season: int) -> pl.DataFrame:
    return nfl.load_players()  # all seasons, not season-specific


# name -> (fetcher, path builder)
DATASETS = {
    "pbp_reg": (fetch_pbp, lambda n, s: RAW_DIR / str(s) / f"{n}_{s}.parquet"),
    "snap_counts_reg": (fetch_snap_counts, lambda n, s: RAW_DIR / str(s) / f"{n}_{s}.parquet"),
    "players": (fetch_players, lambda n, s: RAW_DIR / "players.parquet"),
}


def ingest_one(name: str, season: int, force: bool) -> None:
    fetch, to_path = DATASETS[name]
    path = to_path(name, season)
    if path.exists() and not force:
        print(f"{path} exists; skipping download (use --force)")
        return
    df = fetch(season)
    if df.is_empty():
        raise ValueError(f"{name}: no rows for {season}")
    path.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(path)
    back = pl.read_parquet(path)  # read-back from disk, no network
    assert back.shape == df.shape and back.columns == df.columns and back.equals(df), "read-back mismatch"
    print(f"{name}: {df.height} rows x {df.width} cols -> {path} ({path.stat().st_size / 1e6:.1f} MB, read-back OK)")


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
