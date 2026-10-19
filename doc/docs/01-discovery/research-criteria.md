# Research Criteria and Decision-Support Concept

[← Phase 01 overview](README.md)

- **Phase:** 01 — Discovery
- **Status:** Findings and hypotheses; no scoring rules implemented

## Initial priorities

The user identified three initial high-priority inputs:

1. **Player opportunity / usage** — targets, routes, snap share, carries and relevant participation measures.
2. **Opponent defensive strength** — effectiveness against the applicable play and market type.
3. **Prop line value** — compare estimates against available thresholds **and payouts**.

**Important clarification:** These are priorities, **not the only factors**. Relevance and weighting should change by prop market and be learned/tested rather than assigned arbitrary fixed weights.

## Additional factors desired

| Category | Illustrative features / context |
| --- | --- |
| Recent form | Rolling player production, consistency, role changes |
| Player-specific matchup | Coverage/defender assignments where defensibly measurable |
| Injuries / lineup | Player and teammate availability; opponent changes |
| Game environment | Spread, total, pace, likely play volume, game script uncertainty |
| Team tendencies | Pass/run frequency, personnel usage, coaching changes |
| External conditions | Weather, venue, rest and travel |
| Market context | Prop line, price, timing of quoted odds, book differences |

## Opportunity versus production

A core user insight is that recent production should not be mistaken for repeatable opportunity. For example, 12 targets and 45 receiving yards tell a different story from 3 targets and 90 yards. Neither guarantees the next result. Investigate opportunity, efficiency, game context and uncertainty separately.

## Future analysis journey (hypothesis)

```mermaid
flowchart TD
    A[Discover games and props] --> B[Review core evidence]
    B --> C{Worth deeper research?}
    C -->|Yes| D[Investigate selected prop]
    C -->|No| E[Skip or save for later]
    D --> F[Compare forecast distribution with line and price]
    F --> G[Show supporting, conflicting and missing evidence]
    G --> H[User decides and logs reasoning]
```

The user wants the **ability to direct deeper research** rather than rely exclusively on automatically generated picks.

## Assessment concept (future)

Possible research assessments: **Insufficient Data, Poor Value, Neutral, Potential Value, Strong Value**. Do not use labels such as "perfect bet" or imply certainty. Before launching such labels, establish calibrated probabilities, uncertainty estimates, testing thresholds and price-sensitive expected-value calculations.

**Value vs. probability:** A high probability of winning does not automatically imply a favorable wager. Market price and payout matter. Results and predictive accuracy must be evaluated separately from research usability.

## Open questions (carried to Phase 2)

- Should the MVP start with receiving yards, rushing yards, receptions, or something else?
- Which signals are mandatory in a research view?
- How should data freshness and missing metrics be displayed?
- Should the initial MVP include any model-based scores, or be research-only?
