import polars as pl
import pytest

from nfl_pre_snap import build_viewer as bv

from .conftest import SEASON


def test_team_games_one_row_per_team_per_game(raw_data):
    g = bv.team_games(SEASON)
    assert g.columns == bv.TEAM_COLS
    assert g.height == 4  # 2 games x 2 sides
    assert g.select("team", "week").is_duplicated().sum() == 0


def test_team_games_home_and_away_sides(raw_data):
    g = bv.team_games(SEASON).filter(pl.col("week") == 1)
    kc = g.filter(pl.col("team") == "KC").row(0, named=True)
    buf = g.filter(pl.col("team") == "BUF").row(0, named=True)

    assert (kc["home_away"], kc["opponent_team"], kc["pf"], kc["pa"]) == ("vs", "BUF", 27, 20)
    assert (buf["home_away"], buf["opponent_team"], buf["pf"], buf["pa"]) == ("@", "KC", 20, 27)
    assert (kc["result"], buf["result"]) == ("W", "L")
    # spread_line 3.0 means the home team (KC) is favored; the favorite is shown negative.
    assert (kc["spread"], buf["spread"]) == (-3.0, 3.0)


def test_team_games_joins_own_stats_and_yards_allowed(raw_data):
    g = bv.team_games(SEASON).filter(pl.col("week") == 1)
    kc = g.filter(pl.col("team") == "KC").row(0, named=True)
    assert (kc["pass_yds"], kc["rush_yds"]) == (280, 95)
    assert (kc["pass_yds_allowed"], kc["rush_yds_allowed"]) == (230, 120)
    assert (kc["def_sacks"], kc["def_int"]) == (3.0, 1)


def test_team_games_unplayed_game_has_no_result_or_stats(raw_data):
    g = bv.team_games(SEASON).filter(pl.col("week") == 2)
    assert g["result"].null_count() == 2
    assert g["pass_yds"].null_count() == 2


def test_snaps_map_pfr_to_gsis_and_count_unmapped(raw_data):
    snaps, unmapped = bv.snaps_for_viewer(SEASON)
    assert unmapped == 1
    assert snaps.columns == bv.SNAP_COLS
    # The duplicated pfr_id in players.parquet must not duplicate snap rows.
    assert sorted(snaps["player_id"].to_list()) == ["00-0030506", "00-0031588"]


def test_plays_keep_targets_only_sorted_with_results(raw_data):
    plays = bv.plays_for_viewer(SEASON)
    assert plays.columns == bv.PLAY_COLS
    assert plays["desc"].to_list() == ["catch", "td", "int", "incomplete"]  # by week, then play_id
    assert plays["result"].to_list() == ["Catch", "TD", "INT", "Incomplete"]


def test_build_writes_html_with_all_placeholders_filled(raw_data):
    out = bv.build(SEASON)
    assert out == bv.Path("data/view") / f"player_stats_{SEASON}.html"
    html = out.read_text(encoding="utf-8")
    assert "Travis Kelce" in html
    for token in ("__SEASON__", "__COLS__", "__ROWS__", "__TCOLS__", "__TROWS__", "__DIVS__",
                  "__SCOLS__", "__SROWS__", "__PCOLS__", "__PROWS__"):
        assert token not in html


def test_build_rejects_team_missing_from_divisions(raw_data, monkeypatch):
    monkeypatch.setattr(bv, "DIVISIONS", {"AFC East": ["BUF"]})
    with pytest.raises(ValueError, match="KC"):
        bv.build(SEASON)


def test_main_reports_missing_input(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(tmp_path)
    assert bv.main(["--season", "1999"]) == 1
    assert "player_stats_week_reg_1999.parquet not found" in capsys.readouterr().err
