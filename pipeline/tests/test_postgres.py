"""Only run against the disposable container provided by database/test-migrations.sh."""

import os

import polars as pl
import psycopg
import pytest

from nfl_pre_snap.load_catalog import prepare, publish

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
