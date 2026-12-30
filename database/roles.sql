-- Create or update the deployment accounts. Run as an administrator, before migrations.
-- Expects the psql variables migrator_password, importer_password and api_password.
\set ON_ERROR_STOP on
-- Keep passwords out of the server log if a statement fails.
SET log_statement = 'none';
SET log_min_error_statement = 'panic';
BEGIN;

SELECT format('CREATE ROLE %I', name)
FROM unnest(ARRAY['presnap_migrator', 'presnap_importer', 'presnap_api']) AS name
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = name)
\gexec
ALTER ROLE presnap_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'migrator_password';
ALTER ROLE presnap_importer LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'importer_password';
ALTER ROLE presnap_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'api_password';
ALTER ROLE presnap_api SET default_transaction_read_only = on;

SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database())
\gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO presnap_migrator, presnap_importer, presnap_api', current_database())
\gexec
SELECT format('GRANT CREATE ON DATABASE %I TO presnap_migrator', current_database())
\gexec
GRANT USAGE, CREATE ON SCHEMA public TO presnap_migrator;

-- Only an owner can alter a table. Hand over anything created earlier by the local administrator.
-- This changes ownership records, not rows.
SELECT format('ALTER SCHEMA %I OWNER TO presnap_migrator', nspname)
FROM pg_namespace
WHERE nspname IN ('nfl', 'sample') AND nspowner <> 'presnap_migrator'::regrole
\gexec
SELECT format('ALTER TABLE %s OWNER TO presnap_migrator', oid::regclass)
FROM pg_class
WHERE relkind IN ('r', 'p', 'v', 'm') AND relowner <> 'presnap_migrator'::regrole
  AND (relnamespace IN (SELECT oid FROM pg_namespace WHERE nspname IN ('nfl', 'sample'))
       OR oid IN (to_regclass('public.flyway_schema_history'), to_regclass('public.catalog_imports'),
                  to_regclass('public.api_keys'), to_regclass('public.api_key_monthly_usage')))
\gexec
COMMIT;
