"""Publish typed nflverse snapshots to the local Compose PostgreSQL instance."""

from collections import Counter
import json
import os
from pathlib import Path

import polars as pl
import psycopg
from psycopg import sql

from nflreadpy.utils_date import get_current_season

from .catalog import jobs


def snapshot(path):
    frame = pl.scan_parquet(path)
    # Some feeds change time zones or omit fields across releases.
    for name, dtype in frame.collect_schema().items():
        if isinstance(dtype, pl.Datetime):
            frame = frame.with_columns(pl.col(name).cast(pl.String))
        elif dtype.is_nested():
            frame = frame.with_columns(pl.col(name).map_elements(
                lambda value: json.dumps(value.to_list()), return_dtype=pl.String))
    if "source_season" in frame.collect_schema():
        raise ValueError(f"{path}: unexpected reserved column source_season")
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


def validate_columns(name, source, target):
    if not target:
        raise ValueError(f"Missing nfl.{name}. Start the engine to run Flyway first.")
    extra = sorted(set(source) - set(target))
    missing = sorted(set(target) - set(source))
    if extra or missing:
        raise ValueError(f"nfl.{name}: unexpected columns {extra}, missing columns {missing}. "
                         "Review the source and add a Flyway migration before importing.")


def prepare(cur, name, paths):
    frames = [snapshot(path) for path in paths]
    schema = pl.concat(frames, how="diagonal_relaxed").collect_schema()
    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_schema='nfl' AND table_name=%s""", (name,))
    validate_columns(name, schema, [row[0] for row in cur])
    cur.execute("""SELECT k.column_name FROM information_schema.table_constraints c
                   JOIN information_schema.key_column_usage k
                     USING (constraint_schema, constraint_name, table_name)
                   WHERE c.table_schema='nfl' AND c.table_name=%s
                     AND c.constraint_type='PRIMARY KEY' ORDER BY k.ordinal_position""", (name,))
    keys = [row[0] for row in cur]
    if name == "team_week":  # UNIQUE NULLS NOT DISTINCT, including the 1999 exception
        keys = ["game_id", "team"]
    return name, frames, schema, keys


def identifiers(names):
    return sql.SQL(", ").join(map(sql.Identifier, names))


def upsert(cur, table, data, keys):
    # PostgreSQL parses each batch using the migrated table's column types.
    updates = sql.SQL(", ").join(
        sql.SQL("{0} = excluded.{0}").format(sql.Identifier(col))
        for col in data.columns if col not in keys
    )
    query = sql.SQL("""
        INSERT INTO {table} AS old
        SELECT * FROM json_populate_recordset(NULL::{table}, %s::json)
        ON CONFLICT ({keys}) DO UPDATE SET {updates}
        WHERE old IS DISTINCT FROM excluded
    """).format(table=table, keys=identifiers(keys), updates=updates)
    for batch in data.iter_slices(1000):
        cur.execute(query, (batch.write_json(),))


def unseen_rows(cur, table, data):
    # No reliable key: match complete rows, including repeated identical records.
    # Read one source partition at a time to bound memory for historical feeds.
    query = sql.SQL("SELECT {} FROM {}").format(identifiers(data.columns), table)
    params = ()
    if "source_season" in data.columns:
        query += sql.SQL(" WHERE source_season = %s")
        params = (data["source_season"][0],)
    with cur.connection.cursor(name="existing_rows") as reader:
        reader.execute(query, params)
        existing = Counter(reader)
    keep = []
    for row in data.iter_rows():
        keep.append(existing[row] == 0)
        if existing[row]:
            existing[row] -= 1
    return data.filter(pl.Series(keep))


def publish(cur, name, frames, schema, keys):
    table = sql.Identifier("nfl", name)
    cur.execute(sql.SQL("SELECT EXISTS (SELECT FROM {})").format(table))
    populated = cur.fetchone()[0]
    for frame in frames:
        data = align(frame, schema)
        if data.is_empty():
            raise ValueError(f"Empty snapshot for {name}")
        if populated and keys:
            upsert(cur, table, data, keys)
            continue
        if populated:
            data = unseen_rows(cur, table, data)
        query = sql.SQL("COPY {} ({}) FROM STDIN WITH (FORMAT CSV)").format(
            table, identifiers(schema))
        with cur.copy(query) as copy:
            for batch in data.iter_slices(5000):
                copy.write(batch.write_csv(include_header=False))
        if cur.rowcount != data.height:
            raise ValueError(f"{name}: expected {data.height}, copied {cur.rowcount}")
    print(f"Processed {name}", flush=True)


def connect():
    return psycopg.connect(
        host=os.getenv("PRESNAP_DB_HOST", "127.0.0.1"),
        port=os.getenv("PRESNAP_DB_PORT", "5432"),
        dbname="presnap", user=os.getenv("PRESNAP_DB_USER", "postgres"),
        password=Path("../database/postgres-password").read_text().strip(),
    )


def record_import(cur, name, method):
    cur.execute(sql.SQL("SELECT count(*) FROM {}").format(sql.Identifier("nfl", name)))
    count = cur.fetchone()[0]
    cur.execute("""
        INSERT INTO public.catalog_imports (dataset, row_count, method)
        VALUES (%s, %s, %s)
        ON CONFLICT (dataset) DO UPDATE
        SET row_count = excluded.row_count, method = excluded.method,
            completed_at = clock_timestamp()
    """, (name, count, method))
    return count


def main():
    datasets = {}
    for path, _ in jobs(get_current_season()):
        if not path.exists():
            raise FileNotFoundError(f"Run nfl_pre_snap.catalog first: {path}")
        datasets.setdefault(path.parent.name, []).append(path)

    with connect() as db:
        with db.cursor() as cur:
            # Serialize catalog writers and check every source before the first write.
            cur.execute("SELECT pg_advisory_xact_lock(7241026)")
            plans = [prepare(cur, name, paths) for name, paths in datasets.items()]
            for plan in plans:
                publish(cur, *plan)
                record_import(cur, plan[0], "refresh")


if __name__ == "__main__":
    main()
