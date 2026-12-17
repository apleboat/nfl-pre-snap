"""Ingest scripts with the nflreadpy download replaced by in-memory frames (no network)."""

import polars as pl
import pytest

from nfl_pre_snap import ingest_player_stats, ingest_plays_snaps, ingest_team_data

SEASON = 2025


def frame(season_type_col: str = "season_type") -> pl.DataFrame:
    return pl.DataFrame({"week": [1, 1, 19], season_type_col: ["REG", "REG", "POST"], "x": [1, 2, 3]})


def test_player_stats_fetch_keeps_regular_season(monkeypatch):
    monkeypatch.setattr(ingest_player_stats.nfl, "load_player_stats", lambda **_: frame())
    df = ingest_player_stats.fetch_weekly_player_stats(SEASON)
    assert df["season_type"].unique().to_list() == ["REG"]
    assert df.height == 2


def test_player_stats_fetch_rejects_empty(monkeypatch):
    monkeypatch.setattr(ingest_player_stats.nfl, "load_player_stats", lambda **_: frame().clear())
    with pytest.raises(ValueError, match="no rows"):
        ingest_player_stats.fetch_weekly_player_stats(SEASON)


def test_player_stats_ingest_writes_then_reuses_file(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest_player_stats, "RAW_DIR", tmp_path)
    calls = []

    def fake_fetch(season):
        calls.append(season)
        return frame().filter(pl.col("season_type") == "REG")

    monkeypatch.setattr(ingest_player_stats, "fetch_weekly_player_stats", fake_fetch)
    path = ingest_player_stats.ingest(SEASON)
    assert path == tmp_path / "2025" / "player_stats_week_reg_2025.parquet"
    assert pl.read_parquet(path).height == 2

    ingest_player_stats.ingest(SEASON)  # file exists: no second download
    assert calls == [SEASON]
    ingest_player_stats.ingest(SEASON, force=True)
    assert calls == [SEASON, SEASON]


def test_team_data_ingest_one_writes_skips_and_rejects_empty(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest_team_data, "RAW_DIR", tmp_path)
    monkeypatch.setattr(ingest_team_data, "DATASETS", {"demo": lambda s: frame(), "empty": lambda s: frame().clear()})

    ingest_team_data.ingest_one("demo", SEASON, force=False)
    path = tmp_path / "2025" / "demo_2025.parquet"
    assert pl.read_parquet(path).equals(frame())

    monkeypatch.setattr(ingest_team_data, "DATASETS", {"demo": lambda s: pytest.fail("should not re-download")})
    ingest_team_data.ingest_one("demo", SEASON, force=False)

    monkeypatch.setattr(ingest_team_data, "DATASETS", {"empty": lambda s: frame().clear()})
    with pytest.raises(ValueError, match="no regular-season rows"):
        ingest_team_data.ingest_one("empty", SEASON, force=False)


def test_team_data_main_returns_1_when_a_dataset_fails(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest_team_data, "RAW_DIR", tmp_path)

    def boom(season):
        raise ConnectionError("offline")

    monkeypatch.setattr(ingest_team_data, "DATASETS", {"ok": lambda s: frame(), "bad": boom})
    assert ingest_team_data.main(["--season", str(SEASON)]) == 1
    assert (tmp_path / "2025" / "ok_2025.parquet").exists()


def test_plays_snaps_paths(tmp_path, monkeypatch):
    monkeypatch.setattr(ingest_plays_snaps, "RAW_DIR", tmp_path)
    fakes = {name: (lambda s: frame(), to_path) for name, (_, to_path) in ingest_plays_snaps.DATASETS.items()}
    monkeypatch.setattr(ingest_plays_snaps, "DATASETS", fakes)
    assert ingest_plays_snaps.main(["--season", str(SEASON)]) == 0
    assert (tmp_path / "2025" / "pbp_reg_2025.parquet").exists()
    assert (tmp_path / "2025" / "snap_counts_reg_2025.parquet").exists()
    assert (tmp_path / "players.parquet").exists()  # id map is not season-specific
