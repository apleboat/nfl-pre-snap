"""Only run against the disposable container provided by database/test-migrations.sh."""

import os

import polars as pl
import psycopg
import pytest

from nfl_pre_snap.load_catalog import prepare, publish, record_import
from nfl_pre_snap.refresh import refresh

pytestmark = pytest.mark.skipif("PRESNAP_TEST_PORT" not in os.environ,
                                reason="run database/test-migrations.sh")


def test_refresh_updates_keyed_rows_and_preserves_keyless_duplicates(tmp_path):
    with psycopg.connect(host="127.0.0.1", port=os.environ["PRESNAP_TEST_PORT"],
                         dbname="presnap", user=os.environ["PRESNAP_TEST_USER"],
                         password=os.environ["PRESNAP_TEST_PASSWORD"]) as db:
        with db.cursor() as cur:
            for name, field, value in [
                ("teams", "team_abbr", "DET"), ("trades", "gave", "DET")
            ]:
                cur.execute(f"SELECT * FROM nfl.{name} LIMIT 0")
                row = dict.fromkeys(col.name for col in cur.description)
                row[field] = value
                path = tmp_path / "all.parquet"
                pl.DataFrame([row] * (2 if name == "trades" else 1)).write_parquet(path)
                publish(cur, *prepare(cur, name, [path]))
                if name == "teams":
                    row["team_name"] = "Detroit Lions"
                    pl.DataFrame([row]).write_parquet(path)
                publish(cur, *prepare(cur, name, [path]))
            cur.execute("SELECT team_name FROM nfl.teams")
            assert cur.fetchall() == [("Detroit Lions",)]
            cur.execute("SELECT count(*) FROM nfl.trades")
            assert cur.fetchone() == (2,)


def test_bootstrap_failure_resume_and_replay(tmp_path):
    from nfl_pre_snap.bootstrap import import_one

    with psycopg.connect(host="127.0.0.1", port=os.environ["PRESNAP_TEST_PORT"],
                         dbname="presnap", user=os.environ["PRESNAP_TEST_USER"],
                         password=os.environ["PRESNAP_TEST_PASSWORD"]) as db:
        path = tmp_path / "all.parquet"
        sources = [(path, lambda: pytest.fail("cached data expected"))]
        columns = db.execute("SELECT * FROM nfl.combine LIMIT 0").description
        row = dict.fromkeys(col.name for col in columns)
        row["season"] = 2025
        db.commit()
        pl.DataFrame([row, dict(row, season="bad")]).write_parquet(path)
        with pytest.raises(psycopg.errors.InvalidTextRepresentation):
            import_one(db, "combine", sources)
        with db.transaction():
            assert db.execute("SELECT count(*) FROM nfl.combine").fetchone() == (0,)
            assert db.execute("SELECT count(*) FROM public.catalog_imports WHERE dataset='combine'").fetchone() == (0,)
        pl.DataFrame([row, row]).write_parquet(path)
        import_one(db, "combine", sources)
        path.unlink()
        import_one(db, "combine", sources)
        assert db.execute("SELECT count(*) FROM nfl.combine").fetchone() == (2,)
        assert db.execute("SELECT dataset,row_count FROM public.catalog_imports WHERE dataset='combine'").fetchall() == [
            ("combine", 2)]


def connect():
    return psycopg.connect(host="127.0.0.1", port=os.environ["PRESNAP_TEST_PORT"],
                           dbname="presnap", user=os.environ["PRESNAP_TEST_USER"],
                           password=os.environ["PRESNAP_TEST_PASSWORD"])


@pytest.fixture
def catalog(tmp_path):
    """A loaded catalog of one team and two roster seasons, plus the feeds a refresh would download."""
    feeds = {}
    with connect() as db:
        columns = [col.name for col in db.execute("SELECT * FROM nfl.teams LIMIT 0").description]
        feeds["teams"] = pl.DataFrame([dict.fromkeys(columns) | {"team_abbr": "DET", "team_name": "Old"}])
        feeds["rosters"] = pl.DataFrame({"season": [2026, 2026], "full_name": ["Kept", "Typo"]})
        with db.cursor() as cur:
            cur.execute("DELETE FROM nfl.rosters")
            cur.execute("INSERT INTO nfl.rosters (source_season, full_name) "
                        "VALUES (2025, 'Earlier'), (2026, 'Kept'), (2026, 'Typo')")
            cur.execute("INSERT INTO nfl.teams (team_abbr, team_name) VALUES ('DET', 'Old') "
                        "ON CONFLICT (team_abbr) DO UPDATE SET team_name = excluded.team_name")
            for name in feeds:
                record_import(cur, name, "bootstrap")
    datasets = {"teams": [(tmp_path / "teams" / "all.parquet", lambda: feeds["teams"])],
                "rosters": [(tmp_path / "rosters" / "2026.parquet", lambda: feeds["rosters"])]}
    return feeds, datasets


def state():
    with connect() as db:
        return (
            db.execute("SELECT team_name FROM nfl.teams WHERE team_abbr='DET'").fetchall(),
            db.execute("SELECT source_season, full_name FROM nfl.rosters ORDER BY 1, 2").fetchall(),
            db.execute("SELECT dataset, method, row_count, completed_at FROM public.catalog_imports "
                       "WHERE dataset IN ('teams', 'rosters') ORDER BY 1").fetchall(),
        )


def test_refresh_replaces_corrected_season_and_records_run(catalog):
    feeds, datasets = catalog
    before = state()
    feeds["teams"] = feeds["teams"].with_columns(pl.lit("New").alias("team_name"))
    feeds["rosters"] = pl.DataFrame({"season": [2026] * 3, "full_name": ["Kept", "Fixed", "Fixed"]})
    for _ in range(2):  # repeating a refresh changes nothing
        with connect() as db:
            refresh(db, datasets, season=2026)
        teams, rosters, ledger = state()
        assert teams == [("New",)]
        assert rosters == [(2025, "Earlier"), (2026, "Fixed"), (2026, "Fixed"), (2026, "Kept")]
        assert [row[:3] for row in ledger] == [("rosters", "refresh", 4), ("teams", "refresh", ledger[1][2])]
        assert all(new[3] > old[3] for new, old in zip(ledger, before[2]))


def test_dry_run_saves_nothing(catalog):
    feeds, datasets = catalog
    feeds["teams"] = feeds["teams"].with_columns(pl.lit("New").alias("team_name"))
    before = state()
    with connect() as db:
        refresh(db, datasets, season=2026, dry_run=True)
    assert state() == before


@pytest.mark.parametrize("bad, message", [
    ({"season": [2026], "full_name": ["Only one of many"]}, "fewer than half"),
    ({"season": [2026] * 2, "full_name": ["A", "B"], "gsis_id": ["unknown"] * 2}, "foreign key"),
    ({"season": [2026] * 2, "full_name": ["A", "B"], "surprise": [1, 1]}, "unexpected columns"),
])
@pytest.mark.parametrize("dry_run", [False, True])
def test_failed_refresh_keeps_every_table(catalog, bad, message, dry_run):
    feeds, datasets = catalog
    if message == "fewer than half":
        with connect() as db:
            db.execute("INSERT INTO nfl.rosters (source_season, full_name) VALUES (2026, 'Third')")
    before = state()
    feeds["teams"] = feeds["teams"].with_columns(pl.lit("New").alias("team_name"))
    feeds["rosters"] = pl.DataFrame(bad)
    with connect() as db, pytest.raises(Exception, match=message):
        refresh(db, datasets, season=2026, dry_run=dry_run)
    assert state() == before


@pytest.mark.parametrize("season", [2026, 2027])
def test_missing_file_is_skipped_only_for_a_season_without_rows(catalog, monkeypatch, season):
    monkeypatch.setattr("nfl_pre_snap.bootstrap.sleep", lambda _: None)
    feeds, datasets = catalog
    feeds["teams"] = feeds["teams"].with_columns(pl.lit("New").alias("team_name"))
    feeds["rosters"] = pl.DataFrame()  # a failed download
    before = state()
    with connect() as db:
        if season == 2026:
            with pytest.raises(RuntimeError, match="download failed"):
                refresh(db, datasets, season=season)
            assert state() == before
        else:  # Week 1: some feeds publish their first file days after others
            refresh(db, datasets, season=season)
            teams, rosters, ledger = state()
            assert teams == [("New",)] and rosters == before[1]
            assert [row[1] for row in ledger] == ["bootstrap", "refresh"]


def test_overlapping_refresh_stops_before_downloading(catalog):
    _, datasets = catalog
    datasets = {name: [(path, lambda: pytest.fail("downloaded without the lock"))]
                for name, [(path, _)] in datasets.items()}
    with connect() as holder, connect() as db:
        holder.execute("SELECT pg_advisory_xact_lock(7241026)")
        with pytest.raises(RuntimeError, match="already running"):
            refresh(db, datasets, season=2026)


def test_season_refresh_needs_a_finished_first_import(catalog):
    # Otherwise the ledger would mark one season as the whole table and the importer would skip it.
    _, datasets = catalog
    datasets["snaps"] = [(datasets["rosters"][0][0], lambda: pytest.fail("unexpected download"))]
    with connect() as db, pytest.raises(RuntimeError, match="snaps.*docker compose up"):
        refresh(db, datasets, season=2026)
