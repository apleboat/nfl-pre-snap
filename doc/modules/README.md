# PRESNAP Modules

PRESNAP uses small, replaceable modules to turn football data into research metrics and projections.

## Tiers

| Tier | Meaning |
|---|---|
| **Baseline** | Simple, explainable first implementation using available data. |
| **Advanced** | Improves the baseline with richer data and tested adjustments. |
| **Enhanced** | Adds deeper context or predictive methods if evaluation shows they help. |

A module's tier is independent of the overall app version. Different modules can be upgraded at different times.

## Rules

- Define each module's **inputs, calculation, and output**.
- Use only information available **before the game** for historical predictions.
- Store which module and tier produced each result.
- Test against a simpler baseline before calling an upgrade better.
- Missing inputs should be shown, not guessed.

## Modules

1. [Receiver Role Classification](receiver-role-classification.md)
2. [Defensive Yardage Distribution](defensive-yardage-distribution.md)
3. [Receiving Yards Projection](receiving-yards-projection.md)

**Status:** Design notes. The formulas are starting hypotheses, not validated betting models.
