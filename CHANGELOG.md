# Changelog

All notable changes to PRESNAP are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and PRESNAP uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- The playground can switch between rushing, receiving and passing yards in Stats, Matchup, Teammate absence and Replay. It only offers the kinds a player has.
- Similar matchups in the playground shows carries and rushing yards for quarterbacks.
- `teammateAbsence` includes rushing, receiving or passing yards for any player who has some before the cutoff, such as a receiver who runs the ball.
- `byeWeeks` in player stats and matchup responses lists earlier weeks the player missed because the team was off.
- `position` on each teammate in `teammateOptions`, `suggestedTeammates` and `teammateAbsence`.

### Changed

- Player stats and matchup requests read less data, which makes late-season weeks faster. Responses are unchanged.
- The engine keeps finished answers in memory until the next data refresh, for up to 30 minutes. Repeated requests return in milliseconds and still count toward limits.
- When too many slow calculations run at once, new ones get 503 `SERVER_BUSY` with a `Retry-After` header. Saved answers still work.
- The playground allows each visitor 30 requests a minute instead of 60.

## [1.0.0] - 2026-12-31

### Added

- Ten API endpoints under `/api/v1` for player, team defense and matchup research.
- Pregame cutoff with `beforeWeek` or `week`, which uses only regular-season games from earlier weeks of the same season. Player stats without a cutoff, or with `fullSeason=true`, use all loaded regular-season games in that season.
- Sample sizes (`sampleSize`) and warnings about data limitations (`warnings`) in player stats, matchup and team defense responses.
- RFC 9457 `ProblemDetail` errors with a machine-readable `code`, such as `PLAYER_NOT_FOUND`. Rate-limited requests also get a `Retry-After` header.
- API keys in the `X-API-Key` header, with a per-minute limit and a monthly quota for each key. Responses show what is left in `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-Requests-Remaining`.
- Free Starter keys at `/get-key`, with an email address. The playground and the docs' Try it forms work without a key.
- Automated post-game data refresh and a Docker Compose scheduler that imports new and corrected nflverse data.
- Open-source release: server code under [AGPL-3.0](LICENSE), and code samples and SDKs under [MIT](LICENSE-MIT). The underlying data has its own licenses, described in [DATA_NOTICE.md](DATA_NOTICE.md).
