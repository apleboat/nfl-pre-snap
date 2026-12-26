import polars as pl
import pytest

from nfl_pre_snap import bootstrap
from nfl_pre_snap.catalog import jobs


def test_parent_tables_come_first():
    names = list(dict.fromkeys(path.parent.name for path, _ in jobs(2025)))
    assert names.index("teams") < names.index("schedules") < names.index("officials")
    assert names.index("schedules") < names.index("plays") < names.index("charting")
    assert names.index("players") < names.index("draft")


def test_missing_download_retries_then_reuses_file(tmp_path, monkeypatch):
    delays = []
    monkeypatch.setattr(bootstrap, "sleep", delays.append)

    def load():
        if len(delays) < 2:
            raise ConnectionError("temporary outage")
        return pl.DataFrame({"season": [2025]})

    path = tmp_path / "2025.parquet"
    bootstrap.fetch((path, load))
    assert delays == [1, 2]
    bootstrap.fetch((path, lambda: pytest.fail("unexpected network request")))


def test_download_failure_names_file(tmp_path, monkeypatch):
    monkeypatch.setattr(bootstrap, "sleep", lambda _: None)
    with pytest.raises(RuntimeError, match="2025.parquet.*3 attempts"):
        bootstrap.fetch((tmp_path / "2025.parquet", pl.DataFrame))
