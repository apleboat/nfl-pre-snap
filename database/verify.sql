-- Read-only. Run before and after a migration, then diff the output.
\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT format('SELECT %L AS relation, count(*) AS rows, sum(hash_record_extended(t,0)) AS fingerprint FROM %I.%I t',
              schemaname || '.' || tablename, schemaname, tablename)
FROM pg_tables WHERE schemaname IN ('nfl', 'sample')
ORDER BY schemaname, tablename
\gexec
COMMIT;
