import pytest

from nfl_pre_snap import refresh


def names(datasets):
    return {path.relative_to("data/catalog").as_posix() for files in datasets.values() for path, _ in files}


def test_season_selects_its_files_and_the_shared_tables():
    selected = names(refresh.select(2025, current=2026))
    assert {"player_week/2025.parquet", "rosters/2025.parquet", "schedules/all.parquet"} <= selected
    assert not any("2024" in name or "2026" in name for name in selected)


def test_all_selects_every_season():
    selected = names(refresh.select(None, current=2026))
    assert {"rosters/1920.parquet", "player_week/2026.parquet", "teams/all.parquet"} <= selected


@pytest.mark.parametrize("args", [["--season", "1919"], ["--season", "2999"], ["--season", "2025", "--all"]])
def test_bad_options_stop_before_connecting(args, monkeypatch):
    monkeypatch.setattr(refresh, "connect", lambda: pytest.fail("connected"))
    with pytest.raises(SystemExit) as error:
        refresh.main(args)
    assert error.value.code == 2


def test_failure_exits_nonzero(monkeypatch, capsys):
    def unreachable():
        raise ConnectionError("no database")

    monkeypatch.setattr(refresh, "connect", unreachable)
    assert refresh.main([]) == 1
    assert "no database" in capsys.readouterr().err
