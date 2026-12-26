-- Box scores and snap counts have different coverage and use different ID systems.
CREATE VIEW nfl.player_games AS
WITH appearances AS (
    SELECT s.*, p.gsis_id
    FROM nfl.snaps s
    LEFT JOIN nfl.players p ON p.pfr_id = s.pfr_player_id
)
SELECT coalesce(w.game_id, a.game_id) AS game_id,
       coalesce(w.player_id, a.gsis_id) AS player_id,
       a.pfr_player_id,
       coalesce(w.player_display_name, a.player) AS player_name,
       coalesce(w.season, a.season) AS season,
       coalesce(w.week, a.week) AS week,
       coalesce(w.season_type, a.game_type) AS season_type,
       coalesce(w.team, a.team) AS team,
       coalesce(w.opponent_team, a.opponent) AS opponent_team,
       w.game_id IS NOT NULL AS has_stats,
       a.offense_snaps, a.defense_snaps, a.st_snaps,
       w.passing_yards, w.rushing_yards, w.receiving_yards, w.def_sacks
FROM nfl.player_week w
FULL JOIN appearances a ON a.game_id = w.game_id AND a.gsis_id = w.player_id;
