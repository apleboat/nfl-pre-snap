-- One team's passes in a season. defense_plays starts with the defense, so it can't find an offense.
CREATE INDEX offense_plays ON nfl.plays (season, posteam, week);

-- One team's roster in a week. weekly_roster_player starts with the player.
CREATE INDEX weekly_roster_team ON nfl.weekly_rosters (season, week, team);
