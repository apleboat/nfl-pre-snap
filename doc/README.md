# PRESNAP

NFL player-prop research and predictive analytics platform (working concept).

PRESNAP starts as a personal research tool focused on structured, transparent analysis. Its long-term direction includes probabilistic projections and market-value comparisons, but no predictive edge or financial result is assumed.

## Documentation

| Phase | Status |
| --- | --- |
| [01 — Discovery](docs/01-discovery/README.md) | Documented |
| [02 — Product Definition](docs/02-Product/product-requirements.md) | Approved (October 2026): [requirements](docs/02-Product/product-requirements.md), [v1 scope](docs/02-Product/mvp-scope.md), [milestones](docs/02-Product/development-milestones.md), [vision](docs/02-Product/product-vision.md) |

## Status

**Product definition approved; M1 (sample ingestion) in place.** The pipeline downloads 2025 regular-season data to raw Parquet files and builds a local HTML viewer ([pipeline/README.md](../pipeline/README.md)). The engine is a Spring Boot skeleton. See [architecture.md](architecture.md) for what exists today and [modules/](modules/PRESNAP%20MODULES.md) for module design notes.

Next: the data audit (M2), then the PostgreSQL schema and loaders (M3).

## Documentation conventions

Markdown files in `docs/` are the source of truth for product decisions. Label untested ideas as *hypotheses*, not established facts. Add dates and update decisions when evidence changes.
