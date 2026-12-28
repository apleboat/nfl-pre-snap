#!/bin/sh
# Run by the db-init service before anything else. It is the only container that sees this folder.
set -eu
umask 077
password=/config/postgres-password
shared=/credentials/postgres-password

if [ ! -s "$password" ]; then
    # Reuse the running database's password if only the host file was removed.
    if [ -s "$shared" ]; then cat "$shared" > "$password"; else openssl rand -hex 32 > "$password"; fi
    chown --reference=/config "$password"
fi
# The volume is reachable only by containers that mount it, so their users may read the file.
cat "$password" > "$shared.new"
chmod 444 "$shared.new"
mv "$shared.new" "$shared"

# On Linux, Docker creates missing folders as root and older versions downloaded as root.
owner="$LOCAL_UID:$LOCAL_GID"
blocked() { gosu "$owner" find /data/catalog ! -writable -print -quit 2>&1; }
mkdir -p -m 755 /data/catalog
if [ -n "$(blocked)" ]; then
    find /data -maxdepth 0 -user 0 -exec chown "$owner" {} +
    find /data/catalog -user 0 -exec chown "$owner" {} +
fi
if [ -n "$(blocked)" ]; then
    echo "Warning: user $owner cannot write to pipeline/data/catalog. On Linux, add LOCAL_UID=$(stat -c %u /data/catalog) and LOCAL_GID=$(stat -c %g /data/catalog) to .env." >&2
fi
