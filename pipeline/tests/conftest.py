"""Small hand-made nflverse-shaped fixtures, written to a temp data/raw tree.

The pipeline reads and writes paths relative to the working directory (data/raw/...),
so each test that uses `raw_data` runs with its cwd set to a fresh temp directory.
"""

from pathlib import Path

import polars as pl
import pytest

SEASON = 2025


def schedule() -> pl.DataFrame:
    # Week 1 is played (KC home, favored by 3); week 2 is not played yet (null scores).
    return pl.DataFrame(
        {
            "game_id": ["2025_01_BUF_KC", "2025_02_KC_BUF"],
            "week": [1, 2],
            "gameday": ["2025-09-07", "2025-09-14"],
            "gametime": ["16:25", "20:20"],
            "home_team": ["KC", "BUF"],
            "away_team": ["BUF", "KC"],
            "home_score": [27, None],
            "away_score": [20, None],
            "spread_line": [3.0, -1.5],
            "total_line": [47.5, 49.0],
            "roof": ["outdoors", "dome"],
        }
    )


def team_stats() -> pl.DataFrame:
    return pl.DataFrame(
        {
            "game_id": ["2025_01_BUF_KC", "2025_01_BUF_KC"],
            "team": ["KC", "BUF"],
            "passing_yards": [280, 230],
            "rushing_yards": [95, 120],
            "passing_epa": [6.5, -1.25],
            "rushing_epa": [0.5, 2.0],
            "def_sacks": [3.0, 1.0],
            "def_interceptions": [1, 0],
        }
    )


def players() -> pl.DataFrame:
    # pfr_id -> gsis_id map; includes a row with no pfr_id and a duplicated pfr_id.
    return pl.DataFrame(
        {
            "pfr_id": ["KelcTr00", "KelcTr00", "DiggSt00", None],
            "gsis_id": ["00-0030506", "00-0030506", "00-0031588", "00-0099999"],
        }
    )


def snap_counts() -> pl.DataFrame:
    return pl.DataFrame(
        {
            "pfr_player_id": ["KelcTr00", "DiggSt00", "NobodY00"],
            "week": [1, 1, 1],
            "team": ["KC", "BUF", "BUF"],
            "opponent": ["BUF", "KC", "KC"],
            "offense_snaps": [60, 55, 0],
            "offense_pct": [0.9, 0.8, 0.0],
            "defense_snaps": [0, 0, 20],
            "defense_pct": [0.0, 0.0, 0.3],
            "st_snaps": [2, 0, 10],
            "st_pct": [0.1, 0.0, 0.4],
        }
    )


def pbp() -> pl.DataFrame:
    # play_id 5 is a run and 6 a throwaway (no receiver): neither is a target.
    n = 6
    return pl.DataFrame(
        {
            "play_id": [40, 10, 20, 30, 5, 6],
            "week": [2, 1, 1, 1, 1, 1],
            "pass_attempt": [1, 1, 1, 1, 0, 1],
            "receiver_player_id": ["00-0030506", "00-0030506", "00-0030506", "00-0031588", None, None],
            "complete_pass": [0, 1, 1, 0, 0, 0],
            "touchdown": [0, 0, 1, 0, 0, 0],
            "interception": [0, 0, 0, 1, 0, 0],
            "defteam": ["BUF", "BUF", "BUF", "KC", "BUF", "KC"],
            "qtr": [1] * n,
            "time": ["15:00"] * n,
            "down": [1, 2, 3, 1, 1, 2],
            "ydstogo": [10, 7, 4, 10, 10, 10],
            "yardline_100": [75, 60, 8, 70, 50, 40],
            "air_yards": [12.0, 8.0, 8.0, 15.0, None, None],
            "yards_gained": [0.0, 11.0, 8.0, 0.0, 4.0, 0.0],
            "yards_after_catch": [None, 3.0, 0.0, None, None, None],
            "epa": [-0.5, 1.2, 3.1, -2.4, 0.1, -0.3],
            "desc": ["incomplete", "catch", "td", "int", "run", "throwaway"],
        }
    )


def player_stats() -> pl.DataFrame:
    from nfl_pre_snap.build_viewer import COLUMNS

    rows = {
        "player_display_name": ["Travis Kelce", "Stefon Diggs"],
        "player_id": ["00-0030506", "00-0031588"],
        "position": ["TE", "WR"],
        "team": ["KC", "BUF"],
        "opponent_team": ["BUF", "KC"],
        "week": [1, 1],
    }
    df = pl.DataFrame(rows)
    for c in COLUMNS:
        if c not in df.columns:
            df = df.with_columns(pl.lit(1.0).alias(c))
    return df.select(COLUMNS)


@pytest.fixture
def raw_data(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Write every raw file the viewer reads under tmp_path/data/raw and chdir there."""
    raw = tmp_path / "data" / "raw"
    season_dir = raw / str(SEASON)
    season_dir.mkdir(parents=True)
    schedule().write_parquet(season_dir / f"schedule_reg_{SEASON}.parquet")
    team_stats().write_parquet(season_dir / f"team_stats_week_reg_{SEASON}.parquet")
    snap_counts().write_parquet(season_dir / f"snap_counts_reg_{SEASON}.parquet")
    pbp().write_parquet(season_dir / f"pbp_reg_{SEASON}.parquet")
    player_stats().write_parquet(season_dir / f"player_stats_week_reg_{SEASON}.parquet")
    players().write_parquet(raw / "players.parquet")
    monkeypatch.chdir(tmp_path)
    return raw
