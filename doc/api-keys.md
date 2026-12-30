# API keys walkthrough

## Big picture

The website promises a hosted API with a key, plans and monthly limits. This feature lets the engine check a key, count what it uses and refuse requests over the limit. It is what turns an open demo into a service with free and paid plans. The website's `/get-key` page asks the engine for a free key, and a paid plan is a change to one row.

On your own computer nothing changes. Keys are optional there, and requests without one are limited by address as before.

## 1. Two new tables

[V6](../engine/src/main/resources/db/migration/V6__api_keys.sql) adds two tables to the `public` schema, away from the NFL data.

| Table | One row per | Holds |
| --- | --- | --- |
| `api_keys` | Key | A hash of the key, its first 12 characters, the owner's email, the plan and its two limits |
| `api_key_monthly_usage` | Key and month | How many requests were counted |

A **hash** turns text into a fixed fingerprint that can't be turned back. We store only the SHA-256 hash, so a leaked database holds no usable keys. The first 12 characters are kept to recognise a key in a support request.

A **partial unique index** is a uniqueness rule for some of the rows. Ours allows one *active starter* key per email. Someone with a deactivated or paid key can still get a new one.

## 2. The API account may write to these tables only

The deployed engine signs in as `presnap_api`, which could only read until now. [grants.sql](../database/grants.sql) lets it read, add and update rows in these two tables. It still can't delete anything or change NFL data.

That account also starts every transaction in read-only mode. [`ApiKeyRepository`](../engine/src/main/java/com/presnap/engine/access/ApiKeyRepository.java) runs `SET TRANSACTION READ WRITE` before each write, so every other query keeps the protection.

## 3. Create a key

```sh
export PRESNAP_INTERNAL_SECRET=$(openssl rand -hex 32)
docker compose up --build -d engine
curl -i -X POST http://localhost:8080/internal/api-keys \
  -H "X-Internal-Secret: $PRESNAP_INTERNAL_SECRET" \
  -H 'Content-Type: application/json' -d '{"email": "you@example.com"}'
```

Expect 201 and a key that starts with `ps_live_`. Copy it, because it is never shown again.

```json
{
  "apiKey": "ps_live_...",
  "keyPrefix": "ps_live_1a2b",
  "plan": "starter",
  "perMinuteLimit": 60,
  "monthlyLimit": 5000
}
```

Run it again with the same email and expect 409 `EMAIL_ALREADY_REGISTERED`. A wrong secret gets 401 `INVALID_INTERNAL_SECRET`. With no secret set, the address answers 404.

This endpoint is for our own website's server. When the site runs on Vercel, that server is on another machine, so the public proxy must pass on `POST /internal/api-keys` and nothing else under `/internal/`. The secret protects it.

## 4. Follow a request

An **interceptor** is code Spring runs just before a controller. [`ApiAccessConfiguration`](../engine/src/main/java/com/presnap/engine/ApiAccessConfiguration.java) checks each `/api/` request in this order:

1. **Key.** It hashes `X-API-Key` and looks for an active row. An unknown key gets 401, even where keys are optional. A missing key gets 401 only when `PRESNAP_API_KEY_REQUIRED=true`.
2. **Minute.** A valid key uses its own `per_minute_limit`. Everything else, including refused requests, counts against the caller's address, which slows down guessing. Going over gets 429 with `Retry-After`.
3. **Month.** It adds one to this month's count. A key at its limit gets 429 `MONTHLY_QUOTA_EXCEEDED`, with no `Retry-After` because waiting a minute won't help.

Checking and adding are one SQL statement. If they were two, parallel requests could all read "one left" and all pass.

These requests count toward the minute but not the month: `/players`, `/seasons`, `/seasons/current` and `/teams/{team}/players`. All others count once they pass the minute check, even if the answer is a 400 or 404. Months follow UTC.

```sh
KEY=ps_live_...
curl -i -H "X-API-Key: $KEY" 'http://localhost:8080/api/v1/players/00-0036963/stats?season=2025&beforeWeek=6'
```

| Header | Meaning |
| --- | --- |
| `X-RateLimit-Limit` | Requests allowed each minute |
| `X-RateLimit-Remaining` | Requests left in this minute |
| `X-Requests-Remaining` | Requests left this month. Only with a valid key |

## 5. Manage keys

There is no admin page yet. Use SQL as the administrator.

```sql
-- Turn a key off
UPDATE public.api_keys SET active = false WHERE key_prefix = 'ps_live_1a2b' AND owner_email = 'you@example.com';
-- Move someone to Builder
UPDATE public.api_keys SET plan = 'builder', per_minute_limit = 120, monthly_limit = 25000
WHERE owner_email = 'you@example.com' AND active;
```

Both take effect on the next request.

## 6. How the website uses keys

Both routes run on the site's server. The browser never sees the playground key or the internal secret.

**Playground and Try it.** They call `/api/playground/api/v1/...` on the site. [`route.ts`](../web/app/api/playground/%5B...path%5D/route.ts) does this for each request:

1. It accepts only GET and only addresses under `/api/v1/`. Anything else gets 405 or 404, so `/internal/` can't be reached.
2. It allows each visitor 60 requests a minute and 1,000 a day, then answers 429.
3. It adds `PRESNAP_PLAYGROUND_API_KEY` as `X-API-Key` and sends the request to the engine.
4. If the engine refuses that key, the visitor gets a plain 503, because they can't fix it. The reason is in the server log.

This is a **proxy**: a server that passes requests on for someone else. All visitors share the one key, so a Starter key's 60 a minute is too low. Create the key with an address of your own as in step 3, then raise its limits:

```sql
UPDATE public.api_keys SET plan = 'pro', per_minute_limit = 1200, monthly_limit = 1000000
WHERE owner_email = 'playground@presnap.dev' AND active;
```

**Get a free key.** The form at `/get-key` posts the email to [`/api/keys`](../web/app/api/keys/route.ts). That route allows 5 attempts an hour per visitor, checks the address, and calls `POST /internal/api-keys` with the secret. The form has a **honeypot**, a hidden field that only bots fill in. The page shows the key once.

[guards.ts](../web/app/api/guards.ts) holds the limits and address checks for both routes. To try it all locally, start the engine with a secret as in step 3, put the same `PRESNAP_INTERNAL_SECRET` in `web/.env.local`, restart the web app and open http://localhost:3000/get-key.

| Where | Variable | Value |
| --- | --- | --- |
| Vercel | `NEXT_PUBLIC_API_URL` | `https://api.presnap.dev`. Read at build time, so redeploy after a change |
| Vercel | `PRESNAP_PLAYGROUND_API_KEY` | The key with raised limits. Mark it Sensitive |
| Vercel | `PRESNAP_INTERNAL_SECRET` | The same value as the engine. Mark it Sensitive |
| Engine | `PRESNAP_INTERNAL_SECRET` | From `openssl rand -hex 32` |

The [deployment settings](deployment.md#public-api-settings) list the engine's other variables.

## 7. Run the tests

```sh
(cd engine && ./mvnw package)
./database/test-migrations.sh
node --test web/app/api/guards.test.mjs
```

[ApiAccessTests](../engine/src/test/java/com/presnap/engine/ApiAccessTests.java) checks the order of the rules without a database. [ApiKeyIT](../engine/src/test/java/com/presnap/engine/access/ApiKeyIT.java) signs in to PostgreSQL as `presnap_api` and checks key creation, inactive keys, both limits and 40 parallel requests against a limit of 10.

## Known limits

- Minute counts live in memory. A restart clears them, and two engines would each allow the full amount. Monthly counts are in PostgreSQL and don't have this problem.
- The site's visitor counts are in memory too. Vercel can run several copies of a route, and each copy counts on its own. Add a Vercel Firewall rate limit on `/api/keys` and `/api/playground` for a firm limit.
- Nobody confirms that an email belongs to the person who typed it. Someone could take another person's address, who would then have to write to support.
