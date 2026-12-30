# Changelog

All notable changes to PRESNAP are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and PRESNAP uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-31

### Added

- Ten stable v1 API endpoints under `/api/v1` for player, team defense and matchup research.
- Pregame cutoff with `beforeWeek`, which uses only regular-season games from earlier weeks of the same season. Player stats also support `fullSeason=true` for all loaded regular-season games in that season.
- Response metadata in `meta`, including the sample size (`meta.sampleSize`) and warnings about data limitations (`meta.warnings`).
- Consistent API errors using RFC 9457 `ProblemDetail`.
- Automated post-game data refresh and a Docker Compose scheduler that imports new and corrected nflverse data.
- Open-source release: server code under [AGPL-3.0](LICENSE), and code samples and SDKs under [MIT](LICENSE-MIT). The underlying data has its own licenses, described in [DATA_NOTICE.md](DATA_NOTICE.md).
