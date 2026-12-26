\set ON_ERROR_STOP on
BEGIN;

CREATE SCHEMA IF NOT EXISTS sample;
CREATE TABLE IF NOT EXISTS sample.weekly_receiving (
    player_id text NOT NULL,
    player_display_name text NOT NULL,
    position text NOT NULL,
    team text NOT NULL,
    season integer NOT NULL,
    week integer NOT NULL CHECK (week BETWEEN 1 AND 18),
    game_id text NOT NULL,
    opponent_team text NOT NULL,
    targets integer NOT NULL,
    receptions integer NOT NULL,
    receiving_yards integer NOT NULL,
    receiving_tds integer NOT NULL,
    receiving_air_yards integer NOT NULL,
    receiving_yards_after_catch integer NOT NULL,
    target_share numeric NOT NULL,
    offense_snaps integer NOT NULL,
    offense_pct numeric NOT NULL,
    PRIMARY KEY (player_id, game_id)
);

-- Replace only the disposable sample. A failed import rolls back the whole refresh.
TRUNCATE sample.weekly_receiving;
COPY sample.weekly_receiving FROM '/sample/receiving_2025_sample.csv'
    WITH (FORMAT csv, HEADER MATCH);

COMMIT;
