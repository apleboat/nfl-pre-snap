        # PRESNAP — V1 Scope and Release Boundaries

**Status:** Approved with betting-line requirement added.

## V1 — Research Foundation

**Must have:**
- 2023–2026 NFL data pipeline, built iteratively from a 2025 sample.
- PostgreSQL, validated player/game identities, and traceable sources.
- Game/slate navigation **and** direct player search.
- Receiving yards history, opportunity/usage, opponent defense, matchup context.
- Hybrid research interface: quick overview + deeper detail.
- **Current betting lines from one provider** (spreads, totals, receiving-yard lines where coverage is confirmed).
- Missing-data and data-freshness flags.
- Manual testing on actual research sessions.

**Data requirements vs. aspirations:** Targets/target share and weekly game logs are core. Routes, snap share, and advanced matchup data are essential research priorities **where reliably obtainable**, but claims of complete coverage require a source audit. An initial working prototype can precede full data coverage; v1 should visibly disclose gaps.

**Not v1:** Automated odds-history backfill, research score, automated bet rankings, ML predictions, multi-provider odds comparison, built-in pick tracking, subscription billing.

## Version progression

| Release | Purpose | Key additions |
|---|---|---|
| **V1** | Manual receiving-yards research | Data, matchup research, current betting lines |
| **V2** | Research intelligence | Tested evidence signals and transparent, provisional research scoring |
| **V3** | Predictive intelligence | Validated distributions/probabilities, model evaluation, market-value analysis |

## Release check

V1 is successful when its creator can complete a real receiving-yard research session using the player, matchup, and market information surfaced in PRESNAP, understand where data is absent, and decide independently whether to pursue or skip a prop. Success is assessed through real-use feedback and consistency, not a guaranteed wagering outcome.
