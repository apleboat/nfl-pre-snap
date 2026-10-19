# Success Criteria — Discovery Baseline

[← Phase 01 overview](README.md)

- **Phase:** 01 — Discovery
- **Status:** Proposed measures; not yet tested

## Primary goal

**Make NFL prop research consistent and repeatable.** Speed and prediction quality are secondary objectives to evaluate separately.

## Current baseline

- **Reported research time:** 30–60 minutes per game/slate.
- **Current workflow:** multi-source, informal comparison of several factors.
- **Main frustration:** uncertainty after research and difficulty making consistent over/under evaluations.

## Proposed measurable outcomes

| Dimension | Candidate metric | Initial target / approach |
| --- | --- | --- |
| Consistency | Share of researched props with all required evaluation steps recorded | Aim for 100% once checklist is defined |
| Completeness | Clear visibility of unavailable/stale inputs | Surface missing data for every evaluation |
| Transparency | Decision record includes evidence for/against and reason to skip/select | Record for each completed analysis |
| Efficiency | Median research session duration | Test whether 15–30 minutes is achievable, without reducing quality |
| Coverage | Number of distinct props reviewed per session | Baseline first; do not optimize volume alone |
| Predictive validity (later) | Error, calibration and time-split performance against baselines | Set thresholds only after data/model feasibility research |
| Market value (later) | Price-adjusted expected value and out-of-sample backtests | Include vig and actual historical quoted prices |

The 15–30 minute figure is a **stretch hypothesis**, not an agreed requirement. It should not override the primary goal of consistency.

## Suggested validation process

1. Record three ordinary research sessions (time, sources, props evaluated and reason for decisions).
2. Draft a consistent research checklist and test it manually.
3. Compare subsequent sessions against baseline for completeness, time and clarity.
4. Once data infrastructure exists, cross-check sample metrics against the source and flag stale/incomplete records.
5. If predictive models are introduced, use chronological holdouts and only features knowable before the relevant game/line timestamp; compare against simple baseline models.

## What success does NOT mean

- Guaranteed wins or a "perfect bet".
- A profitable track record inferred from a handful of wagers.
- A model's confident wording being treated as proof of statistical quality.
