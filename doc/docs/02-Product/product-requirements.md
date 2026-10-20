# PRESNAP — Product Requirements (Phase 02)

**Status:** Approved scope, October 2026  
**Product:** Personal-first NFL prop research platform  
**Initial market:** Receiving yards

## Vision

PRESNAP centralizes NFL statistics, opponent context, player opportunity, and betting lines so its primary user can investigate receiving-yard props with a consistent, evidence-based workflow. It is a **research tool**, not an automated pick generator. Expansion into other markets and a potential paid product will depend on actual utility and validation.

## Problem and success criteria

Current research is fragmented across schedules, betting platforms, and statistics providers. The user spends approximately **30–60 minutes** per research session, with inconsistent methods and uncertainty about how to weigh competing evidence.

**Primary v1 outcome:** Manually research an NFL receiving-yard prop in one place with clear source context and missing-data indicators. Validate by using PRESNAP on real NFL slates and identifying where external research is still needed. Research consistency matters more than making a profitability claim.

## Primary user and workflow

**User:** Project creator (personal-first; public use is a possible later direction).

1. Browse an upcoming NFL slate **or** search a player directly.
2. Inspect game environment and available betting lines.
3. Open player research: weekly receiving production, opportunity, and trends.
4. Compare the player with the opposing defense and available matchup information.
5. Expand detailed data views, examine conflicting signals, and make a **manual** decision.

UI direction: a quick overview with expandable analysis, not a forced step-by-step wizard.

## V1 functional requirements

- **Data:** Ingest and validate available data for **2023–2025 and the current 2026 season**; develop/test initially with a small 2025 sample. Preserve original files and source metadata.
- **Storage:** PostgreSQL with a **general NFL data model** reusable for other markets, rather than a receiving-yards-only schema.
- **Player research:** Search player profiles; see game-by-game receiving production, usage/opportunity, and recent trends.
- **Essential opportunity:** Targets and target share; pursue routes and snap share **where reliably available**. Mark source, coverage, and gaps; do not invent metrics.
- **Opponent research:** Team defensive measures and verifiable player/coverage matchup context. Start with reliable team measures while auditing advanced coverage sources.
- **Slate:** Browse games and access matchup context.
- **Betting lines — required in v1:** Integrate **one** odds/data provider for available **current NFL spreads, totals, and receiving-yard lines**, with displayed source and retrieval time. Provider selection and actual market coverage remain unverified; these are dependencies, not implemented capabilities.
- **Data quality:** Surface missing, stale, or unsupported data; avoid treating missing values as zero or silently presenting incomplete research as complete.
- **Manual research:** No automated bet recommendation, score, or confidence label presented as a prediction in v1.

## Nonfunctional requirements

- Repeatable ingestion; idempotent loads; validation for duplicates, identifier joins, season/week coverage, and source changes.
- Preserve raw source data and distinguish ingestion time from game time / publication time.
- Handle upstream outages and incomplete current-season publication without false completeness claims.
- Record licensing and commercial-use constraints per provider before any public monetization.

## Explicitly outside v1

- Research scores, weighted evaluation formulas, and automated evidence ratings (**v2**, after manual experimentation).
- Predictive ML, calibrated over/under probabilities, and model-based expected value (**v3**, pending validation).
- Historical odds backfill; built-in pick/research tracking; multiple odds providers; paid subscriptions.
- Scheduled ingestion is a **later engineering milestone** after manual runs are reliable (though part of the intended ongoing pipeline).

## Acceptance criteria

The first personally usable v1 allows the user to select a real game or search a player, view their receiving-game history and essential available usage data, examine opposing defensive context, see current available market lines from one provider, and identify missing or stale data. Manual real-slate sessions determine whether the research is usable. There is no requirement that the tool produce betting recommendations or profitable results.

## Open dependencies (not decided)

- Select one odds provider and verify that its actual available markets include the needed current NFL data; evaluate access, price, update frequency, terms, and rate limits.
- Audit routes, snap share, advanced player/coverage tracking, and defensive source coverage for 2023–2026; confirm which sources and years are reliable.
- Design entity mapping across providers (players, teams, games, event IDs), plus publication/freshness metadata.
- Define acceptable missing-data thresholds and acceptable freshness for each feature.
