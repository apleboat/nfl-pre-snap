-- Run as presnap_migrator after every migration, so new tables are covered too.
\set ON_ERROR_STOP on
BEGIN;
GRANT USAGE ON SCHEMA nfl TO presnap_importer, presnap_api;

-- The importer adds and corrects rows. It never deletes them or changes tables.
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA nfl TO presnap_importer;
GRANT SELECT, INSERT, UPDATE ON public.catalog_imports TO presnap_importer;

GRANT SELECT ON ALL TABLES IN SCHEMA nfl TO presnap_api;
COMMIT;
