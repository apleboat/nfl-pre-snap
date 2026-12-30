#!/bin/sh
# Run from the repository root after packaging the engine.
set -eu
container=$(docker run -d --rm --tmpfs /var/lib/postgresql/data -p 127.0.0.1::5432 -e POSTGRES_DB=presnap \
    -e POSTGRES_PASSWORD="$(openssl rand -hex 24)" postgres:16)
trap 'docker stop "$container" >/dev/null' EXIT
port=$(docker port "$container" 5432/tcp | cut -d: -f2)
export SPRING_DATASOURCE_USERNAME=postgres
export SPRING_DATASOURCE_URL="jdbc:postgresql://127.0.0.1:$port/presnap"
export SPRING_DATASOURCE_PASSWORD=$(docker exec "$container" printenv POSTGRES_PASSWORD)
query() {
    docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d presnap -At "$@"
}
for attempt in $(seq 1 30); do
    docker exec "$container" pg_isready -h 127.0.0.1 -U postgres -d presnap >/dev/null && break
    sleep 1
done
test "$(query -c "select count(*) from pg_tables where schemaname='nfl'")" = 0
migrate() {
    java -jar engine/target/engine-*.jar --spring.main.web-application-type=none
}
migrate
test "$(query -c "select count(*) from pg_tables where schemaname='nfl'")" = 26
query <<'SQL'
INSERT INTO nfl.schedules(game_id) VALUES ('game');
INSERT INTO nfl.players(gsis_id,pfr_id) VALUES ('player','pfr');
INSERT INTO nfl.snaps(game_id,pfr_player_id,offense_snaps) VALUES ('game','pfr',10);
INSERT INTO nfl.player_week(game_id,player_id) VALUES ('game','historical');
SQL
migrate
test "$(query -c 'select count(*) from public.flyway_schema_history where success')" = 7
test "$(query -c 'select count(*) from nfl.player_games')" = 2
test "$(query -c 'select player_id from nfl.player_games where not has_stats and offense_snaps=10')" = player
query -c "insert into nfl.player_week(game_id,player_id) values ('game','player')"
test "$(query -c 'select count(*) from nfl.player_games where has_stats and offense_snaps=10')" = 1
test "$(query -c 'select count(*) from sample.weekly_receiving')" = 0
echo 'Empty database, repeat startup and player-game joins passed'

# Deployment accounts. Applying them twice must work, and Flyway must run without an administrator.
password=$(openssl rand -hex 24)
for attempt in first second; do
    query -q -v migrator_password="$password" -v importer_password="$password" -v api_password="$password" < database/roles.sql
    (export SPRING_DATASOURCE_USERNAME=presnap_migrator SPRING_DATASOURCE_PASSWORD="$password"; migrate)
    query -q -U presnap_migrator < database/grants.sql
done
allowed() { query -q -U "$1" -c "$2" >/dev/null; }
denied() {
    if message=$(query -q -U "$1" -c "$2" 2>&1); then
        echo "Expected $1 to be refused: $2" >&2
        exit 1
    fi
    case $message in
        *'permission denied'*|*'must be owner'*) ;;
        *) echo "$1 failed for another reason: $message" >&2; exit 1 ;;
    esac
}
allowed presnap_migrator 'BEGIN; ALTER TABLE nfl.teams ADD COLUMN probe text; CREATE TABLE nfl.probe(id int); ROLLBACK'
denied presnap_migrator 'CREATE ROLE probe'
allowed presnap_importer 'BEGIN; UPDATE nfl.schedules SET week = 1; SELECT * FROM public.catalog_imports; ROLLBACK'
allowed presnap_importer 'BEGIN; DELETE FROM nfl.rosters; ROLLBACK'
denied presnap_importer 'DELETE FROM nfl.schedules'
denied presnap_importer 'DELETE FROM public.catalog_imports'
denied presnap_importer 'TRUNCATE nfl.schedules'
denied presnap_importer 'DROP TABLE nfl.schedules'
denied presnap_importer 'CREATE TABLE nfl.probe(id int)'
denied presnap_importer 'SELECT * FROM public.flyway_schema_history'
allowed presnap_api 'SELECT * FROM nfl.player_games'
# The missing grant must stop writes even when the read-only default is switched off.
denied presnap_api 'SET transaction_read_only = off; INSERT INTO nfl.teams(team_abbr) VALUES (1)'
denied presnap_api 'SET transaction_read_only = off; UPDATE nfl.schedules SET week = 1'
denied presnap_api 'SET transaction_read_only = off; CREATE TABLE public.probe(id int)'
denied presnap_api 'SELECT * FROM public.flyway_schema_history'
allowed presnap_api "BEGIN READ WRITE; INSERT INTO public.api_keys(key_prefix,key_hash,owner_email,plan,per_minute_limit,monthly_limit)
    VALUES ('ps_live_test', repeat('0',64), 'grants@example.com', 'pro', 1, 1); UPDATE public.api_keys SET active = false;
    INSERT INTO public.api_key_monthly_usage SELECT id, '2026-12', 1 FROM public.api_keys; ROLLBACK"
denied presnap_api 'SET transaction_read_only = off; DELETE FROM public.api_keys'
denied presnap_api 'SET transaction_read_only = off; DELETE FROM public.api_key_monthly_usage'
denied presnap_api 'SET transaction_read_only = off; UPDATE public.catalog_imports SET row_count = 1'
denied presnap_importer 'SELECT * FROM public.api_keys'
echo 'Deployment account permissions passed'

# Exercise the Python loader as the importer when its environment is available.
if [ -x pipeline/.venv/bin/python ]; then
    export PRESNAP_TEST_PORT="$port" PRESNAP_TEST_USER=presnap_importer PRESNAP_TEST_PASSWORD="$password"
    (cd pipeline && .venv/bin/python -m pytest -q tests/test_postgres.py)
fi
test "$(query -c "select count(*) from pg_constraint where connamespace='nfl'::regnamespace and contype='p'")" = 16
test "$(query -c "select count(*) from pg_constraint where connamespace='nfl'::regnamespace and contype='f' and convalidated")" = 49
if query -c "insert into nfl.snaps(game_id,pfr_player_id) values ('missing','pfr')" 2>/dev/null; then
    echo 'Expected invalid game reference to fail' >&2
    exit 1
fi
# ApiKeyIT signs in as presnap_api, so it needs that account's password.
export PRESNAP_TEST_API_PASSWORD="$password"
(cd engine && ./mvnw -B '-Dtest=*IT' test)
