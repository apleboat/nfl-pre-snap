from datetime import datetime, timedelta
import sys

import pytest

from nfl_pre_snap import schedule
from nfl_pre_snap.schedule import EASTERN, next_run


def runs(start, days):
    now = datetime.fromisoformat(start).replace(tzinfo=EASTERN)
    end, found = now + timedelta(days=days), []
    while (now := next_run(now)) < end:
        found.append(f"{now:%a %H:%M}")
    return found


def test_in_season_week():
    assert runs("2026-10-05T00:00", 7) == [  # a Monday
        "Mon 01:00", "Mon 23:30", "Tue 01:00", "Wed 06:00", "Thu 23:30", "Fri 01:00",
        "Sat 16:30", "Sat 20:00", "Sat 23:30", "Sun 01:00", "Sun 16:30", "Sun 20:00", "Sun 23:30"]


def test_offseason_week():
    assert runs("2026-07-06T00:00", 7) == ["Wed 06:00"]


@pytest.mark.parametrize("now, expected", [
    ("2026-02-28T17:00", "2026-02-28T20:00"),  # last day in season
    ("2026-02-28T23:30", "2026-03-04T06:00"),  # Sunday, March 1 is already offseason
    ("2026-08-30T12:00", "2026-09-01T01:00"),  # Monday, August 31 is still offseason
    ("2026-12-31T23:30", "2027-01-01T01:00"),
])
def test_season_and_year_boundaries(now, expected):
    result = next_run(datetime.fromisoformat(now).replace(tzinfo=EASTERN))
    assert result.replace(tzinfo=None) == datetime.fromisoformat(expected)


def test_daylight_saving_keeps_eastern_clock_times():
    # 1:00 AM happens twice on November 1, 2026. Run at the first one only.
    assert runs("2026-10-31T23:30", 1) == ["Sun 01:00", "Sun 16:30", "Sun 20:00"]
    first = next_run(datetime(2026, 10, 31, 23, 30, tzinfo=EASTERN))
    assert first.utcoffset() == timedelta(hours=-4)
    assert next_run(first.replace(hour=1, minute=5, fold=1)).hour == 16
    assert next_run(first).utcoffset() == timedelta(hours=-5)


@pytest.mark.parametrize("code", [0, 3])
def test_run_logs_start_exit_code_and_duration(capfd, code):
    schedule.run([sys.executable, "-c", f"print('refresh output'); raise SystemExit({code})"])
    start, output, finish = capfd.readouterr().out.splitlines()
    assert "refresh started at" in start
    assert output == "refresh output"
    assert f"exit code {code}, duration" in finish
