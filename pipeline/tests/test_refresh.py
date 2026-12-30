from contextlib import nullcontext
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest

from nfl_pre_snap import engine_cache, refresh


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


@pytest.mark.parametrize("args, clears", [([], 1), (["--dry-run"], 0)])
def test_only_a_saved_refresh_clears_the_engine_cache(args, clears, monkeypatch):
    calls = []
    monkeypatch.setattr(refresh, "connect", lambda: nullcontext())
    monkeypatch.setattr(refresh, "refresh", lambda *_: [("teams", 1, 1, 0, 1)])
    monkeypatch.setattr(refresh.engine_cache, "clear", lambda: calls.append(1))
    assert refresh.main(args) == 0
    assert len(calls) == clears


@pytest.mark.parametrize("status", [200, 401])
def test_clearing_sends_the_secret_and_never_fails(status, monkeypatch, capsys):
    seen = []

    class Engine(BaseHTTPRequestHandler):
        def do_POST(self):
            seen.append((self.path, self.headers["X-Internal-Secret"]))
            self.send_response(status)
            self.end_headers()

        def log_message(self, *_):
            pass

    monkeypatch.delenv("PRESNAP_INTERNAL_SECRET", raising=False)
    engine_cache.clear()  # no secret, no request
    server = HTTPServer(("127.0.0.1", 0), Engine)
    Thread(target=server.handle_request, daemon=True).start()
    monkeypatch.setenv("PRESNAP_INTERNAL_SECRET", "test-secret")
    monkeypatch.setenv("PRESNAP_ENGINE_URL", f"http://127.0.0.1:{server.server_port}")
    engine_cache.clear()
    server.server_close()
    assert seen == [("/internal/cache/clear", "test-secret")]
    output = capsys.readouterr().out
    assert ("cleared" in output and "not cleared" not in output) == (status == 200)
    engine_cache.clear()  # the engine is off now
    assert "not cleared" in capsys.readouterr().out
