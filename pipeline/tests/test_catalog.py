import polars as pl
import pytest

from nfl_pre_snap.catalog import download, jobs
from nfl_pre_snap.load_catalog import align, snapshot


def test_snapshot_paths_do_not_overlap():
    paths = [path for path, _ in jobs(2025)]
    assert len(set(paths)) == len(paths)
    assert any(path.as_posix().endswith("rosters/1920.parquet") for path in paths)


def test_downloads_are_not_kept_in_memory():
    from nflreadpy.config import get_config

    assert get_config().cache_mode == "off"


def test_snapshot_reuse_and_rejected_refresh(tmp_path):
    path = tmp_path / "2025.parquet"
    original = pl.DataFrame({"season": ["2025"], "week": [1]})
    assert download((path, lambda: original))
    assert download((path, lambda: pytest.fail("cache miss")))
    for invalid in (original.clear(), pl.DataFrame({"season": [2024]})):
        assert not download((path, lambda: invalid), force=True)
        assert pl.read_parquet(path).equals(original)


def test_historical_columns_align_by_name_and_missing_values_stay_null(tmp_path):
    paths = [tmp_path / f"{year}.parquet" for year in (2024, 2025)]
    pl.DataFrame({"jersey": [9]}).write_parquet(paths[0])
    pl.DataFrame({"snaps": [0], "jersey": ["09"]}).write_parquet(paths[1])
    frames = [snapshot(path) for path in paths]
    schema = pl.concat(frames, how="diagonal_relaxed").collect_schema()
    result = pl.concat([align(frame, schema) for frame in frames])
    assert result["snaps"].to_list() == [None, 0]
    assert result["jersey"].to_list() == ["9", "09"]
    assert result["source_season"].to_list() == [2024, 2025]


def test_schema_drift_stops_import():
    from nfl_pre_snap.load_catalog import validate_columns

    with pytest.raises(ValueError, match="unexpected columns .*new_stat"):
        validate_columns("player_week", ["player_id", "new_stat"], ["player_id"])
    with pytest.raises(ValueError, match="Flyway"):
        validate_columns("player_week", ["player_id"], [])
