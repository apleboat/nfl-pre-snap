-- Run as presnap_migrator after every migration, so new tables are covered too.
\set ON_ERROR_STOP on
BEGIN;
GRANT USAGE ON SCHEMA nfl TO presnap_importer, presnap_api;

-- The importer adds and corrects rows. It never changes tables.
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA nfl TO presnap_importer;
-- These nine tables have no unique key to update by, so a refresh deletes and reloads their rows.
GRANT DELETE ON nfl.combine, nfl.contracts, nfl.depth_charts, nfl.injuries, nfl.officials,
    nfl.opportunity, nfl.rosters, nfl.trades, nfl.weekly_rosters TO presnap_importer;
GRANT SELECT, INSERT, UPDATE ON public.catalog_imports TO presnap_importer;

GRANT SELECT ON ALL TABLES IN SCHEMA nfl TO presnap_api;
-- The API creates keys and counts requests. These are the only tables it can write to.
GRANT SELECT, INSERT, UPDATE ON public.api_keys, public.api_key_monthly_usage TO presnap_api;
COMMIT;
