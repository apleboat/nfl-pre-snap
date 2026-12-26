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
test "$(query -c 'select count(*) from public.flyway_schema_history where success')" = 5
test "$(query -c 'select count(*) from nfl.player_games')" = 2
test "$(query -c 'select player_id from nfl.player_games where not has_stats and offense_snaps=10')" = player
query -c "insert into nfl.player_week(game_id,player_id) values ('game','player')"
test "$(query -c 'select count(*) from nfl.player_games where has_stats and offense_snaps=10')" = 1
test "$(query -c 'select count(*) from sample.weekly_receiving')" = 0
echo 'Empty database, repeat startup and player-game joins passed'
# Exercise the Python loader when its environment is available.
if [ -x pipeline/.venv/bin/python ]; then
    export PRESNAP_TEST_PORT="$port"
    (cd pipeline && .venv/bin/python -m pytest -q tests/test_postgres.py)
fi
test "$(query -c "select count(*) from pg_constraint where connamespace='nfl'::regnamespace and contype='p'")" = 16
test "$(query -c "select count(*) from pg_constraint where connamespace='nfl'::regnamespace and contype='f' and convalidated")" = 49
if query -c "insert into nfl.snaps(game_id,pfr_player_id) values ('missing','pfr')" 2>/dev/null; then
    echo 'Expected invalid game reference to fail' >&2
    exit 1
fi
(cd engine && ./mvnw -B -Dtest=PlayerStatsIT test)
