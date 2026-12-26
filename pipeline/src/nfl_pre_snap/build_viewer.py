"""Build a self-contained HTML viewer from a raw player-stats Parquet file.

Usage:
    uv run python -m nfl_pre_snap.build_viewer            # season 2025
    uv run python -m nfl_pre_snap.build_viewer --season 2026
Output: data/view/player_stats_<season>.html (git-ignored; open it in a browser).
"""

import argparse
import json
import sys
import webbrowser
from pathlib import Path

import polars as pl

# Curated subset for the viewer; the Parquet file keeps all columns.
COLUMNS = [
    "player_display_name", "player_id", "position", "team", "opponent_team", "week",
    "targets", "receptions", "receiving_yards", "receiving_tds",
    "receiving_air_yards", "receiving_yards_after_catch", "receiving_epa",
    "target_share", "air_yards_share", "wopr", "racr", "fantasy_points_ppr",
]

TEAM_COLS = [
    "team", "week", "gameday", "gametime", "home_away", "opponent_team", "result", "pf", "pa",
    "spread", "total_line", "roof", "pass_yds", "rush_yds", "pass_yds_allowed", "rush_yds_allowed",
    "pass_epa", "rush_epa", "def_sacks", "def_int",
]

# nflverse team_stats has no division column; static NFL alignment (unchanged since 2002).
DIVISIONS = {
    "AFC East": ["BUF", "MIA", "NE", "NYJ"], "AFC North": ["BAL", "CIN", "CLE", "PIT"],
    "AFC South": ["HOU", "IND", "JAX", "TEN"], "AFC West": ["DEN", "KC", "LV", "LAC"],
    "NFC East": ["DAL", "NYG", "PHI", "WAS"], "NFC North": ["CHI", "DET", "GB", "MIN"],
    "NFC South": ["ATL", "CAR", "NO", "TB"], "NFC West": ["ARI", "LA", "SF", "SEA"],
}


def team_games(season: int) -> pl.DataFrame:
    """One row per team per game: schedule context + that team's stats + opponent yards allowed."""
    raw = Path("data/raw") / str(season)
    sch = pl.read_parquet(raw / f"schedule_reg_{season}.parquet")
    ts = pl.read_parquet(raw / f"team_stats_week_reg_{season}.parquet")

    def side(home: bool) -> pl.DataFrame:
        me, opp = ("home", "away") if home else ("away", "home")
        sign = -1.0 if home else 1.0  # spread_line > 0 means home favored; show favorite as negative
        return sch.select(
            pl.col("game_id"), pl.col("week"), pl.col("gameday"), pl.col("gametime"),
            pl.col(f"{me}_team").alias("team"), pl.col(f"{opp}_team").alias("opponent_team"),
            pl.lit("vs" if home else "@").alias("home_away"),
            pl.col(f"{me}_score").alias("pf"), pl.col(f"{opp}_score").alias("pa"),
            (pl.col("spread_line") * sign).alias("spread"), pl.col("total_line"), pl.col("roof"),
        )

    g = pl.concat([side(True), side(False)])
    g = g.with_columns(
        pl.when(pl.col("pf").is_null()).then(None)
        .when(pl.col("pf") > pl.col("pa")).then(pl.lit("W"))
        .when(pl.col("pf") < pl.col("pa")).then(pl.lit("L"))
        .otherwise(pl.lit("T")).alias("result")
    )
    mine = ts.select(
        "game_id", "team",
        pl.col("passing_yards").alias("pass_yds"), pl.col("rushing_yards").alias("rush_yds"),
        pl.col("passing_epa").alias("pass_epa"), pl.col("rushing_epa").alias("rush_epa"),
        "def_sacks", pl.col("def_interceptions").alias("def_int"),
    )
    allowed = ts.select(
        "game_id", pl.col("team").alias("opponent_team"),
        pl.col("passing_yards").alias("pass_yds_allowed"), pl.col("rushing_yards").alias("rush_yds_allowed"),
    )
    return (
        g.join(mine, on=["game_id", "team"], how="left")
        .join(allowed, on=["game_id", "opponent_team"], how="left")
        .select(TEAM_COLS)
    )


SNAP_COLS = [
    "player_id", "week", "team", "opponent", "offense_snaps", "offense_pct",
    "defense_snaps", "defense_pct", "st_snaps", "st_pct",
]
PLAY_COLS = [
    "player_id", "week", "defteam", "qtr", "time", "down", "ydstogo", "yardline_100",
    "air_yards", "yards_gained", "yards_after_catch", "result", "epa", "desc",
]


def snaps_for_viewer(season: int) -> tuple[pl.DataFrame, int]:
    """Snap counts keyed by gsis player_id (via the pfr_id map). Returns (rows, unmapped_count)."""
    raw = Path("data/raw")
    sn = pl.read_parquet(raw / str(season) / f"snap_counts_reg_{season}.parquet")
    ids = (
        pl.read_parquet(raw / "players.parquet")
        .select(pl.col("pfr_id").alias("pfr_player_id"), pl.col("gsis_id").alias("player_id"))
        .drop_nulls()
        .unique("pfr_player_id")
    )
    m = sn.join(ids, on="pfr_player_id", how="left")
    unmapped = m["player_id"].null_count()
    return m.filter(pl.col("player_id").is_not_null()).select(SNAP_COLS), unmapped


def plays_for_viewer(season: int) -> pl.DataFrame:
    """Targeted pass plays (one row per target) keyed by the receiver's gsis player_id."""
    pbp = pl.read_parquet(Path("data/raw") / str(season) / f"pbp_reg_{season}.parquet")
    t = pbp.filter((pl.col("pass_attempt") == 1) & pl.col("receiver_player_id").is_not_null())
    t = t.with_columns(
        pl.col("receiver_player_id").alias("player_id"),
        pl.when(pl.col("interception") == 1).then(pl.lit("INT"))
        .when(pl.col("touchdown") == 1).then(pl.lit("TD"))
        .when(pl.col("complete_pass") == 1).then(pl.lit("Catch"))
        .otherwise(pl.lit("Incomplete")).alias("result"),
    )
    return t.sort("week", "play_id").select(PLAY_COLS)


TEMPLATE = Path(__file__).with_name("viewer.html").read_text(encoding="utf-8")


def build(season: int) -> Path:
    src = Path("data/raw") / str(season) / f"player_stats_week_reg_{season}.parquet"
    if not src.exists():
        raise FileNotFoundError(f"{src} not found; run nfl_pre_snap.ingest_player_stats and ingest_team_data first")
    df = pl.read_parquet(src).select(COLUMNS)
    rows = json.dumps(df.rows(), separators=(",", ":")).replace("</", "<\\/")
    sn, sn_unmapped = snaps_for_viewer(season)
    pl_rows = plays_for_viewer(season)
    print(f"snap rows: {sn.height} ({sn_unmapped} unmapped to a player id, dropped); target plays: {pl_rows.height}")
    tg = team_games(season)
    divs = {t: d for d, ts_ in DIVISIONS.items() for t in ts_}
    missing = set(tg["team"]) - set(divs)
    if missing:
        raise ValueError(f"teams missing from DIVISIONS: {sorted(missing)}")
    html = (
        TEMPLATE.replace("__SEASON__", str(season))
        .replace("__TCOLS__", json.dumps(TEAM_COLS))
        .replace("__TROWS__", json.dumps(tg.rows(), separators=(",", ":")))
        .replace("__DIVS__", json.dumps(divs))
        .replace("__SCOLS__", json.dumps(SNAP_COLS))
        .replace("__SROWS__", json.dumps(sn.rows(), separators=(",", ":")))
        .replace("__PCOLS__", json.dumps(PLAY_COLS))
        .replace("__PROWS__", json.dumps(pl_rows.rows(), separators=(",", ":")))
        .replace("__COLS__", json.dumps(COLUMNS))
        .replace("__ROWS__", rows)
    )
    out = Path("data/view") / f"player_stats_{season}.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    return out


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--season", type=int, default=2025)
    args = p.parse_args(argv)
    try:
        out = build(args.season)
    except Exception as e:
        print(f"build failed for season {args.season}: {e!r}", file=sys.stderr)
        return 1
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")
    webbrowser.open(out.resolve().as_uri())
    return 0


if __name__ == "__main__":
    sys.exit(main())
