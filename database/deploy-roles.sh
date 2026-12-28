#!/bin/sh
# Run by the roles service in compose.deploy.yaml.
set -eu
umask 077
for role in migrator importer api; do
    file=/roles/$role/postgres-password
    if [ ! -s "$file" ]; then
        openssl rand -hex 32 > "$file.new"
        chmod 444 "$file.new"
        mv "$file.new" "$file"
    fi
done
PGPASSWORD=$(cat /credentials/postgres-password)
export PGPASSWORD
# psql reads the files itself, so passwords never appear in the process list.
psql -X -q -h postgres -U postgres -d presnap <<'SQL'
\set migrator_password `cat /roles/migrator/postgres-password`
\set importer_password `cat /roles/importer/postgres-password`
\set api_password `cat /roles/api/postgres-password`
\i /sql/roles.sql
SQL
echo 'Deployment accounts ready'
