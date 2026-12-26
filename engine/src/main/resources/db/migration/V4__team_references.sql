-- All observed codes here match teams. plays.posteam has historical exceptions.
ALTER TABLE nfl.plays ADD FOREIGN KEY (defteam) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.plays ADD FOREIGN KEY (home_team) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.plays ADD FOREIGN KEY (away_team) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.pfr_pass ADD FOREIGN KEY (opponent) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.pfr_rush ADD FOREIGN KEY (opponent) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.pfr_rec ADD FOREIGN KEY (opponent) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.pfr_def ADD FOREIGN KEY (opponent) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.ngs_passing ADD FOREIGN KEY (team_abbr) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.ngs_rushing ADD FOREIGN KEY (team_abbr) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.ngs_receiving ADD FOREIGN KEY (team_abbr) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE nfl.opportunity ADD FOREIGN KEY (posteam) REFERENCES nfl.teams (team_abbr) DEFERRABLE INITIALLY DEFERRED;
