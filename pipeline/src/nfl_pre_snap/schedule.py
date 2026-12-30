"""Run the data refresh after NFL game windows. All times are US Eastern."""

import subprocess
import sys
from datetime import UTC, datetime, time, timedelta
from time import monotonic, sleep
from zoneinfo import ZoneInfo

EASTERN = ZoneInfo("America/New_York")
REFRESH = [sys.executable, "-m", "nfl_pre_snap.refresh"]
MON, TUE, WED, THU, FRI, SAT, SUN = range(7)
IN_SEASON_MONTHS = {9, 10, 11, 12, 1, 2}
IN_SEASON = {
    MON: ["01:00", "23:30"],
    TUE: ["01:00"],
    WED: ["06:00"],
    THU: ["23:30"],
    FRI: ["01:00"],
    SAT: ["16:30", "20:00", "23:30"],
    SUN: ["01:00", "16:30", "20:00", "23:30"],
}
OFFSEASON = {WED: ["06:00"]}


def next_run(now):
    # Compare in UTC, because an Eastern clock time can happen twice when daylight saving ends.
    for offset in range(8):
        day = now.date() + timedelta(days=offset)
        week = IN_SEASON if day.month in IN_SEASON_MONTHS else OFFSEASON
        for clock in week.get(day.weekday(), []):
            due = datetime.combine(day, time.fromisoformat(clock), EASTERN)
            if due.astimezone(UTC) > now.astimezone(UTC):
                return due


def log(message):
    print(f"[scheduler] {message}", flush=True)


def stamp(moment):
    return f"{moment:%a %Y-%m-%d %H:%M:%S %Z}"


def run(command=REFRESH):
    log(f"refresh started at {stamp(datetime.now(EASTERN))}")
    start = monotonic()
    code = subprocess.run(command).returncode
    log(f"refresh finished: exit code {code}, duration {monotonic() - start:.1f}s")


def main():
    while True:
        due = next_run(datetime.now(EASTERN))
        log(f"next refresh at {stamp(due)}")
        # Short sleeps notice clock changes, such as a laptop waking up.
        while (left := due.timestamp() - datetime.now(UTC).timestamp()) > 0:
            sleep(min(left, 60))
        run()


if __name__ == "__main__":
    main()
