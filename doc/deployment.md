# Container permissions and deployment accounts

## Big picture

PRESNAP runs as a few containers that share one PostgreSQL database. On your own computer they all sign in as the database administrator, which keeps `docker compose up` a single step. On a public server that would be risky: a bug in the public API could change or delete the NFL data.

This setup limits what each part can do. Containers get only the files they need, and a deployment uses a separate database account for each job. If one part breaks or is attacked, the damage stays small. It also prepares PRESNAP for hosting, because the public API can then only read the NFL data.

| | Local (`compose.yaml`) | Deployment (add `compose.deploy.yaml`) |
| --- | --- | --- |
| Migrations | `postgres` administrator | `presnap_migrator` |
| Import | `postgres` administrator | `presnap_importer` |
| Public API | `postgres` administrator | `presnap_api` |
| Database port on the host | `127.0.0.1:5432` | None |

## Step 1: Share the password without sharing the folder

`db-init` runs first and then exits. It runs [prepare.sh](../database/prepare.sh), which does three things:

1. Creates `database/postgres-password` with a random value if the file is missing. The file is private to you and ignored by Git.
2. Copies it into a Docker volume named `credentials`. Other containers mount that volume read-only instead of the `database/` folder.
3. Makes `pipeline/data/catalog/` writable for the importer.

**Why:** the host file is private to your user. On Linux the engine runs as another user and could not read it. Docker Desktop hides this problem on a Mac. The copy in the volume is readable by any user *inside a container that mounts it*, and other containers cannot see it.

`db-init` is the only container that sees the whole `database/` folder. It needs root to set file ownership, so it has no network access and exits once it finishes.

## Step 2: Run the importer without root

The `ingest` container runs as user 1000, the first user on most Linux computers. It can write to only two places: the download folder and a temporary folder in memory. Both `ingest` and `engine` also have these limits:

- `read_only`: the container cannot change its own files.
- `cap_drop: [ALL]`: it has none of root's special powers, which Linux calls capabilities.
- `no-new-privileges`: it cannot gain powers later.

On a Mac or Windows with Docker Desktop, no setup is needed. On Linux, run `id -u` and `id -g`. If either is not 1000, and you want to own the downloaded files, create a `.env` file in the repository root before the first start:

```sh
printf 'LOCAL_UID=%s\nLOCAL_GID=%s\n' "$(id -u)" "$(id -g)" > .env
```

## Step 3: Give each job its own database account

[roles.sql](../database/roles.sql) creates three accounts, and [grants.sql](../database/grants.sql) sets what they can do with the data.

| Account | Can | Cannot |
| --- | --- | --- |
| `presnap_migrator` | Create and change tables. It owns them | Create accounts or act as an administrator |
| `presnap_importer` | Read, add and update NFL rows and import records. Delete rows in the nine tables without a key | Delete from other tables, change tables, read the migration history |
| `presnap_api` | Read the `nfl` tables. Read, add and update API keys and their usage | Change NFL data, delete anything, or read the migration history |

A **role** is PostgreSQL's word for an account. A **grant** gives a role one permission. An **owner** can change or drop a table, so only the migrator owns tables. On an existing database, `roles.sql` moves ownership from `postgres` to the migrator. That changes who owns the tables and leaves the rows alone.

## Step 4: Start in deployment mode

> **Back up an existing database first.** The commands below keep your volume, but a copy protects you from mistakes.

```sh
docker compose -f compose.yaml -f compose.deploy.yaml up --build -d
```

The second file changes the first. Services then run in this order:

```mermaid
flowchart LR
  I[db-init] --> P[(postgres)] --> R["roles<br/>administrator"] --> M["migrate<br/>presnap_migrator"] --> G["grants<br/>presnap_migrator"] --> E["engine<br/>presnap_api"] --> N["ingest<br/>presnap_importer"]
```

1. `roles` creates a random password per account on the first start, each in its own volume. It then creates or updates the accounts.
2. `migrate` runs Flyway from the engine image without a web server.
3. `grants` runs after every migration, so new tables are covered.
4. `engine` starts with Flyway off and signs in as `presnap_api`. It never sees the other passwords.
5. `ingest` loads any missing data as `presnap_importer`.
6. `scheduler` refreshes the data after each game window, also as `presnap_importer`. It needs no extra option.

Check its history with `docker compose -f compose.yaml -f compose.deploy.yaml logs scheduler`. To refresh by hand in this mode, tell the script to use both files:

```sh
COMPOSE_FILE=compose.yaml:compose.deploy.yaml scripts/refresh-data.sh
```

The [data refresh walkthrough](data-refresh.md) covers the schedule and what happens on failure.

Use both `-f` options for every later command, such as `ps`, `logs` and `down`. To return to local mode, run `docker compose up -d --remove-orphans`. The administrator can still use every table.

For a managed database, run `roles.sql` once as its administrator and pass the three passwords as psql variables. Its administrator may need to be a member of `presnap_migrator` before it can transfer ownership. This has not been tested on a managed service.

## Step 5: Check the limits

In deployment mode, list which account each connection uses. Expect `presnap_api`.

```sh
docker compose -f compose.yaml -f compose.deploy.yaml exec postgres \
  psql -U postgres presnap -c "SELECT DISTINCT usename FROM pg_stat_activity WHERE client_addr IS NOT NULL"
```

Try to delete data as the API. Expect `permission denied`.

```sh
docker compose -f compose.yaml -f compose.deploy.yaml exec postgres \
  psql -U presnap_api presnap -c "SET transaction_read_only = off; DELETE FROM nfl.teams"
```

[test-migrations.sh](../database/test-migrations.sh) checks each rule in the table above against a disposable database.

## Public API settings

Compose passes these settings to the engine. Put them in the repository root `.env` before starting the stack in step 4. For a standalone Java process, export them in its shell.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PRESNAP_ALLOWED_ORIGINS` | `http://localhost:3000`, or `*` with `compose.deploy.yaml` | Comma-separated browser origins for API and health GETs. Include scheme and port, omit paths. `*` lets every website call the API. |
| `PRESNAP_RATE_LIMIT_PER_MINUTE` | `60` | Positive integer shared across all `/api/**` routes for one IP in each 60-second window. Applies to requests without a valid key. |
| `PRESNAP_MAX_HEAVY_REQUESTS` | `8` | How many slow calculations run at once. More get [503 `SERVER_BUSY`](caching.md#5-refuse-extra-work-quickly). Stay below 10, the engine's number of database connections. |
| `PRESNAP_API_KEY_REQUIRED` | `false`, always `true` with `compose.deploy.yaml` | Whether `/api/` requests need an [API key](api-keys.md). |
| `PRESNAP_INTERNAL_SECRET` | Empty | Turns on `POST /internal/api-keys` and `POST /internal/cache/clear`. Compose also gives it to `ingest` and `scheduler`, so a refresh can [clear saved answers](caching.md). Use a long random value, such as from `openssl rand -hex 32`. |
| `SERVER_FORWARD_HEADERS_STRATEGY` | `none` | Leave off for direct access. Use `native` only behind a trusted proxy. |
| `PRESNAP_TRUSTED_PROXIES` | `(?!)` | Tomcat proxy allowlist. The default matches nothing. Use narrow comma-separated CIDRs for the proxy peers seen by Tomcat. |

For example, if Caddy connects directly from IPv4 loopback to a standalone engine, use these settings.

```dotenv
PRESNAP_ALLOWED_ORIGINS=*
PRESNAP_RATE_LIMIT_PER_MINUTE=60
SERVER_FORWARD_HEADERS_STRATEGY=native
PRESNAP_TRUSTED_PROXIES=127.0.0.1/32
```

With Docker the peer may be the bridge gateway. Verify the actual proxy address before setting the allowlist. Keep port 8080 private. Configure Caddy to overwrite untrusted forwarded headers. If Cloudflare fronts Caddy, have Caddy accept client IPs only from verified Cloudflare peers and pass the verified address in `X-Forwarded-For`. Tomcat reads the chain from the right through trusted hops. Never trust every address. Without forwarding, all visitors behind a proxy share its quota.

For a local playground on another port, include it explicitly, for example `PRESNAP_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3002,http://127.0.0.1:3002`. CORS controls browser access. Command-line clients are not affected by it. Browsers may send `X-API-Key` and read the rate limit headers. The engine never allows cookies or logins from other websites, which is why `*` is safe. Use `*` on its own, not in a list.

Route `/swagger-ui.html`, `/swagger-ui/**`, `/v3/api-docs`, `/v3/api-docs/**`, `/actuator/health` and `/api/**` through the same HTTPS host at its root. If the website runs elsewhere, such as on Vercel, also route `POST /internal/api-keys`, which [creates free keys](api-keys.md#6-how-the-website-uses-keys). Route nothing else under `/internal/`. Point monitoring at `/actuator/health`. See the [walkthrough](public-api.md) for checks and limits.

## Before you host it publicly

- The API still listens on `127.0.0.1` only. Put a reverse proxy with HTTPS in front of it.
- Database traffic is not encrypted. That is fine inside one Compose network, but use TLS if the database is on another machine.
- `postgres`, `engine` and `scheduler` restart after a server reboot, as long as Docker itself starts at boot. On Linux, check with `systemctl is-enabled docker`. A service you stopped yourself stays stopped.
- Set up backups. A Docker volume is not a backup.
- The API needs a key. The website's playground and Try it use the site's own key, `PRESNAP_PLAYGROUND_API_KEY`. The engine's own research page sends none, so it gets 401 in this mode.
- To replace a deployment password, remove that account's `*_credentials` volume while the stack is down, then start again. Never remove `postgres_data`, which holds the database.
