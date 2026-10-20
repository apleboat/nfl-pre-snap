# PRESNAP — Development Milestones

**Status:** Proposed execution sequence based on approved Phase 02 scope. Complete milestones incrementally; do not wait to ingest every historical season before testing the whole pipeline.

| Milestone | Work | Done when |
|---|---|---|
| **M1 — Sample ingestion** | Use `nflreadpy` to inspect and save 2025 weekly player stats; retain raw Parquet files. | Reproducible load, documented columns/IDs, successful offline read. |
| **M2 — Data audit** | Map receiving, usage, defense, and advanced tracking feature availability by season, source, and pregame freshness. | Essential fields, gaps, restrictions, and provenance documented. |
| **M3 — PostgreSQL** | Design general-purpose schema, implement loaders, verify player/team/game joins and reruns. | Sample queries are correct; repeated loads do not duplicate rows. |
| **M4 — Historical + current coverage** | Backfill 2023–2025; ingest available 2026 updates. | Coverage and last-update status can be inspected. |
| **M5 — Research backend** | Build player, game, matchup, and defensive research queries/APIs. | Real datasets can be explored without direct file inspection. |
| **M6 — Betting lines** | Choose and connect one provider for current spreads, totals, receiving-yard lines; store source and retrieval timestamps. | Supported current lines appear for covered games and players; gaps shown honestly. |
| **M7 — Research interface** | Add slate browsing, player search, receiving-yard history, usage, opponent analysis, expandable details. | Complete manual research flow works for covered players/games. |
| **M8 — Manual validation** | Use PRESNAP on actual NFL slates, note missing data and friction, fix major gaps. | Personally usable research prototype meeting approved v1 scope. |
| **Later — Scheduling** | Automate vetted data refresh with monitoring/retries after ingestion runs reliably manually. | Documented refresh policy, observable failures, reproducible runs. |

## Engineering priorities

1. **Correctness before breadth:** test with a small sample; design for additional seasons and future markets.
2. **Traceability:** capture source, update time, IDs, and known gaps.
3. **Separation of concerns:** source-specific fetchers → raw snapshots → validated transforms → PostgreSQL → research API → interface.
4. **No premature intelligence:** investigate and manually test the data before attempting scoring in v2 or predictive ML in v3.

## Near-term next action

Inspect the existing 2025 weekly player dataset and HTML viewer, verify that individual weekly records and identifiers are preserved, then perform the receiving-yards feature availability audit before committing the PostgreSQL schema.
