# Defensive Yardage Distribution Module

**Purpose:** Measure how a defense's allowed receiving yards are distributed across offensive roles (WR1, WR2, WR3, WR4+, TE, RB).

## Baseline

**Inputs:** Opponent receiving game logs and pregame role classifications, for games completed before the target matchup.

**Formula:**

```text
Role Yardage Share = Yards Allowed to Role / Total Receiving Yards Allowed
Role Yards Allowed per Game = Yards Allowed to Role / Games Sampled
```

**Example (hypothetical):** Across five games, a defense allows 1,050 total receiving yards, including 420 to WR1s.

```text
WR1 share = 420 / 1,050 = 40%
WR1 yards allowed per game = 420 / 5 = 84
```

**Output:** Defensive team, role, games sampled, yardage share, and yards allowed per game.

Use non-overlapping role groups so yardage isn't counted twice. Keep total *receiving* yards consistent between numerator and denominator. A high role share alone does **not** prove an easy matchup.

## Advanced — Later

Improve role classifications and compare performance against opponent-adjusted expectations rather than raw shares alone.

## Enhanced — Future

Account for injuries, coverage assignments, defensive personnel, scheme, and role-specific matchup context.

**Status:** Baseline formula defined; roles and data joins need implementation and testing.
