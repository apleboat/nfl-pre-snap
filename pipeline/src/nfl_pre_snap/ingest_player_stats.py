"""Ingest weekly NFL player stats from nflverse (via nflreadpy) into a local Parquet file.

Usage:
    uv run python -m nfl_pre_snap.ingest_player_stats            # season 2025
    uv run python -m nfl_pre_snap.ingest_player_stats --season 2026
    uv run python -m nfl_pre_snap.ingest_player_stats --force    # re-download
"""

import argparse
import sys
from pathlib import Path

import nflreadpy as nfl
import polars as pl

RAW_DIR = Path("data/raw")
ID_COLUMNS = ["player_id", "player_name", "player_display_name"]


def fetch_weekly_player_stats(season: int) -> pl.DataFrame:
    """Download weekly player stats for one season; keep regular-season rows only."""
    df = nfl.load_player_stats(seasons=season, summary_level="week")
    if df.is_empty():
        raise ValueError(f"nflreadpy returned no rows for season {season}")
    print(f"season_type values returned: {df['season_type'].unique().sort().to_list()}")
    return df.filter(pl.col("season_type") == "REG")


def save_raw(df: pl.DataFrame, season: int) -> Path:
    path = RAW_DIR / str(season) / f"player_stats_week_reg_{season}.parquet"
    path.parent.mkdir(parents=True, exist_ok=True)
    df.write_parquet(path)
    return path


def profile(df: pl.DataFrame) -> None:
    print(f"\nrows: {df.height}  columns: {df.width}")
    print(f"weeks: {df['week'].min()}-{df['week'].max()}")
    print("\ndtypes:")
    for name, dtype in df.schema.items():
        print(f"  {name}: {dtype}")
    print("\nfirst 5 records:")
    with pl.Config(tbl_cols=12, tbl_width_chars=160):
        print(df.head(5))
    ids = [c for c in ID_COLUMNS if c in df.columns]
    print(f"\nplayer identifiers: {ids}")
    for c in ids:
        print(f"  {c}: {df[c].n_unique()} unique")
    nulls = df.null_count().row(0, named=True)
    print("\ncolumns with missing values (count):")
    for name, n in sorted(nulls.items(), key=lambda kv: -kv[1]):
        if n:
            print(f"  {name}: {n}")


def verify_readback(original: pl.DataFrame, path: Path) -> None:
    """Read the saved file from disk (no network) and confirm it matches."""
    back = pl.read_parquet(path)
    assert back.shape == original.shape, f"shape mismatch {back.shape} vs {original.shape}"
    assert back.columns == original.columns, "column mismatch"
    assert back.equals(original), "data mismatch"
    print(f"\nread-back OK: {path} ({path.stat().st_size / 1e6:.1f} MB, shape {back.shape})")


def ingest(season: int, force: bool = False) -> Path:
    path = RAW_DIR / str(season) / f"player_stats_week_reg_{season}.parquet"
    if path.exists() and not force:
        print(f"{path} exists; reading from disk (use --force to re-download)")
        df = pl.read_parquet(path)
    else:
        df = fetch_weekly_player_stats(season)
        path = save_raw(df, season)
    profile(df)
    verify_readback(df, path)
    return path


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--season", type=int, default=2025)
    p.add_argument("--force", action="store_true", help="re-download even if file exists")
    args = p.parse_args(argv)
    try:
        ingest(args.season, args.force)
    except Exception as e:  # network, empty season, schema, or disk errors
        print(f"ingest failed for season {args.season}: {e!r}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
