-- Run with psql against the local presnap database after loading the catalog.
\set ON_ERROR_STOP on

-- Which tables are available, and how wide is each one?
SELECT table_name, count(*) AS columns
FROM information_schema.columns
WHERE table_schema = 'nfl' AND table_name IN (SELECT tablename FROM pg_tables WHERE schemaname = 'nfl')
GROUP BY table_name ORDER BY table_name;

-- Include roster members even if they never recorded a box-score stat.
SELECT season, count(DISTINCT team) AS teams, count(DISTINCT gsis_id) AS roster_ids
FROM nfl.rosters WHERE season >= 2024 GROUP BY season ORDER BY season;

-- Check coverage before aggregating an in-progress season.
SELECT season, season_type, max(week) AS last_week, count(DISTINCT game_id) AS games,
       count(DISTINCT player_id) AS stat_ids, count(*) AS stat_rows
FROM nfl.player_week WHERE season >= 2024
GROUP BY season, season_type ORDER BY season, season_type;

-- Player names change. Use IDs and preserve historical rows without a profile.
SELECT w.season, count(*) AS unmatched_rows
FROM nfl.player_week w LEFT JOIN nfl.players p ON p.gsis_id = w.player_id
WHERE p.gsis_id IS NULL GROUP BY w.season ORDER BY w.season;

-- Compare several positions without mixing regular season and playoffs.
SELECT player_display_name, position, sum(passing_yards) AS pass_yds,
       sum(rushing_yards) AS rush_yds, sum(receiving_yards) AS rec_yds,
       sum(def_sacks) AS sacks, sum(fg_made) AS field_goals
FROM nfl.player_week
WHERE season = 2025 AND season_type = 'REG'
  AND player_display_name IN ('Josh Allen', 'Saquon Barkley', 'Amon-Ra St. Brown',
                              'Myles Garrett', 'Brandon Aubrey')
GROUP BY player_id, player_display_name, position ORDER BY position;
