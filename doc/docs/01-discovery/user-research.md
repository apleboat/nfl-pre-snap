# User Research — Initial Self-Interview

[← Phase 01 overview](README.md)

- **Phase:** 01 — Discovery
- **Method:** Informal self-interview
- **Sample size:** 1 (creator / primary user)
- **Status:** Qualitative findings, not externally validated

## Current workflow (as-is)

| Step | Behavior | Sources mentioned | Friction / observation |
| --- | --- | --- | --- |
| 1. Survey slate | Look at the upcoming NFL games. | Real app, ESPN | Starting point is game-focused. |
| 2. Read game context | Check favorites/spreads and over/under game totals to judge likely scoring environments. | Sportsbooks / game apps | Game totals are a heuristic, not proof of a specific prop outcome. |
| 3. Browse props | Look through available or popular player lines. | Underdog Fantasy, PrizePicks, FanDuel | Research fatigue can push the user toward popular options. |
| 4. Check defenses | Look up opposing defensive quality and pass coverage, including team ratings. | SumerSports defensive pages, Pro Football Reference | Requires switching between sites and reconciling metrics. |
| 5. Assess player | Weigh usage, matchup, injuries and hot streaks. | Several sources | Usage/opportunity is particularly important to the user. |
| 6. Decide or pass | Consider over/under, then select or skip the prop. | Personal judgment | Often unsure how much to trust conflicting signals. |

## Sources explicitly mentioned

- Underdog Fantasy — prop discovery / selections
- PrizePicks — prop discovery / selections
- FanDuel — lines and betting context
- Real app — game slate and game context
- ESPN — games and statistics
- SumerSports — https://sumersports.com/teams/defensive/
- Pro Football Reference — historical/team stats

These are **current user tools**, not approved data-ingestion providers. Terms, licensing, APIs and coverage must be researched separately.

## Direct research insights (paraphrased)

- Research sessions typically take **30–60 minutes** per game/slate.
- Main priority is a **consistent research process**.
- The user looks for likely **opportunity** (e.g., a receiver who might earn many targets), because volume makes a performance outcome more plausible, even though it cannot guarantee yards or a win.
- The user does not want a tool limited to three factors; all relevant factors should be considered in context.
- The desired flow allows the user to explore interesting props, investigate deeper, and eventually view a transparent value assessment rather than only receiving a blind pick list.

## Pain points

| Finding | Evidence from interview | Product implication to test |
| --- | --- | --- |
| Fragmented workflow | Moves between game, prop and defense sources | Consider unified research context |
| Inconsistent method | Factors are considered manually, sometimes quickly | Consider a standard evaluation checklist |
| Discovery bias | Popular props become the default when browsing becomes tiring | Consider broad, filterable exploration |
| Decision ambiguity | Uncertain about over versus under after research | Show contradictory and missing evidence |
| Difficulty interpreting volume | Wants confidence a player will receive opportunities | Separate opportunity from conversion/production |

## Assumptions to validate later

- A single view can consolidate legally and reliably available data.
- Research time can be reduced without hiding important context.
- Explicit, repeatable criteria will improve clarity.
- Probability estimates can be calibrated well enough to provide informative comparisons against market odds.

## Research gaps

- Observe and time real sessions instead of relying on recall.
- Capture examples of decisions made under conflicting evidence.
- Establish which markets/positions the user researches most frequently.
- Interview additional users if commercialization becomes a real goal.
