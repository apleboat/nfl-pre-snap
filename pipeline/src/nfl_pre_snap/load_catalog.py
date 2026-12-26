"""Publish typed nflverse snapshots to the local Compose PostgreSQL instance."""

import json
import os
from pathlib import Path

import polars as pl
import psycopg
from psycopg import sql

from nflreadpy.utils_date import get_current_season

from .catalog import jobs

TYPES = {
    pl.String: "text", pl.Int32: "integer", pl.Int64: "bigint",
    pl.Float64: "double precision", pl.Float32: "real",
    pl.Date: "date", pl.Boolean: "boolean",
}


def snapshot(path):
    frame = pl.scan_parquet(path)
    # Some feeds change time zones or omit fields across releases.
    for name, dtype in frame.collect_schema().items():
        if isinstance(dtype, pl.Datetime):
            frame = frame.with_columns(pl.col(name).cast(pl.String))
        elif dtype.is_nested():
            frame = frame.with_columns(pl.col(name).map_elements(
                lambda value: json.dumps(value.to_list()), return_dtype=pl.String))
    if path.stem.isdigit():
        frame = frame.with_columns(pl.lit(int(path.stem)).alias("source_season"))
    return frame


def align(frame, schema):
    """Keep the union of fields across seasons without filling missing stats with zero."""
    present = frame.collect_schema()
    return frame.select(
        pl.col(key).cast(dtype) if key in present else pl.lit(None, dtype).alias(key)
        for key, dtype in schema.items()
    ).collect()


def publish(cur, name, paths):
    frames = [snapshot(path) for path in paths]
    schema = pl.concat(frames, how="diagonal_relaxed").collect_schema()
    table = sql.Identifier("nfl", name)
    columns = sql.SQL(", ").join(
        sql.SQL("{} {}").format(sql.Identifier(key), sql.SQL(TYPES[dtype]))
        for key, dtype in schema.items()
    )
    cur.execute(sql.SQL("CREATE TABLE IF NOT EXISTS {} ({})").format(table, columns))
    cur.execute(sql.SQL("TRUNCATE {}").format(table))
    names = sql.SQL(", ").join(map(sql.Identifier, schema))
    rows = 0
    with cur.copy(sql.SQL("COPY {} ({}) FROM STDIN WITH (FORMAT CSV)").format(table, names)) as copy:
        for frame in frames:
            data = align(frame, schema)
            for batch in data.iter_slices(5000):
                copy.write(batch.write_csv(include_header=False))
            rows += data.height
    if cur.rowcount != rows:
        raise ValueError(f"{name}: expected {rows}, copied {cur.rowcount}")
    print(name, rows, flush=True)


def main():
    datasets = {}
    for path, _ in jobs(get_current_season()):
        if not path.exists():
            raise FileNotFoundError(f"Run nfl_pre_snap.catalog first: {path}")
        datasets.setdefault(path.parent.name, []).append(path)

    with psycopg.connect(host="127.0.0.1", port=os.getenv("PRESNAP_DB_PORT", "5432"),
                         dbname="presnap", user="postgres",
                         password=Path("../database/postgres-password").read_text().strip()) as db:
        with db.cursor() as cur:
            cur.execute("CREATE SCHEMA IF NOT EXISTS nfl")
            for name, paths in datasets.items():
                publish(cur, name, paths)
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS players_id ON nfl.players(gsis_id)")
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS player_game ON nfl.player_week(player_id, game_id)")
            cur.execute("CREATE INDEX IF NOT EXISTS player_season ON nfl.player_week(player_id, season, week)")
            cur.execute("CREATE INDEX IF NOT EXISTS plays_game ON nfl.plays(game_id, play_id)")


if __name__ == "__main__":
    main()
