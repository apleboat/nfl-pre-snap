#!/bin/sh
# Refresh nflverse data in the running Compose database. See doc/data-refresh.md.
#   scripts/refresh-data.sh [--season YEAR | --all] [--dry-run]
set -eu
cd "$(dirname "$0")/.."

if ! docker compose exec -T postgres pg_isready -q -h 127.0.0.1 -U postgres -d presnap; then
    echo "PostgreSQL is not ready. Start the stack with: docker compose up -d" >&2
    exit 1
fi
docker compose build --quiet ingest
# After saving, the refresh clears the engine's cache if PRESNAP_INTERNAL_SECRET is set.
# --no-deps leaves the running engine and database containers alone.
exec docker compose run --rm --no-deps -T --entrypoint /pipeline/.venv/bin/python \
    ingest -m nfl_pre_snap.refresh "$@"
