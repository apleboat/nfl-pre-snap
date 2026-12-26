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
                         dbname="presnap", user="postgres",
                         password=os.environ["SPRING_DATASOURCE_PASSWORD"]) as db:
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
