# Receiving Yards Projection Module

**Purpose:** Produce a simple receiving-yard estimate for a player before a game, then compare it to a sportsbook line.

## Baseline

**Inputs:** Player's pregame season receiving-yard average, upcoming opponent, player role, defense's role-specific yards allowed per game, and league role-average receiving yards per game.

**Formula (starting hypothesis):**

```text
Matchup Factor = Defense Role Yards Allowed / League Role Yards Average
Projected Yards = Player Pregame Average × Matchup Factor
Difference vs Line = Projected Yards − Sportsbook Line
```

**Example (entirely hypothetical):**

```text
Puka average = 90 yards
49ers WR1 yards allowed/game = 84
League WR1 average = 74.5
Matchup factor = 84 / 74.5 = 1.128
Projection = 90 × 1.128 ≈ 101.5 yards
Line = 88.5 → difference = +13.0 yards
```

**Output:** Projected yards, comparison to the line, and calculation inputs. A positive difference means the projection is above the line; it does **not** by itself establish over probability, value, or a recommended bet.

## Advanced — Later

Test recent-game trends, targets, routes, snaps, and offensive opportunity adjustments. Only keep changes that improve historical accuracy.

## Enhanced — Future

Add quarterback and offensive-line context, injuries, detailed coverage matchups, uncertainty estimates, and validated predictive models.

**Status:** Baseline formula is untested. Before using it to judge bets, check whether its matchup adjustment outperforms the unadjusted player average on historical pregame data.
