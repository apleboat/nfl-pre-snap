-- The key itself is never stored. A SHA-256 hash is enough to recognise it.
CREATE TABLE public.api_keys (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    key_prefix text NOT NULL,
    key_hash text NOT NULL UNIQUE CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    owner_email text NOT NULL CHECK (owner_email = lower(owner_email)),
    plan text NOT NULL CHECK (plan IN ('starter', 'builder', 'pro')),
    per_minute_limit integer NOT NULL CHECK (per_minute_limit > 0),
    monthly_limit integer NOT NULL CHECK (monthly_limit > 0),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- One free key per person. A deactivated key or a paid plan does not block a new one.
CREATE UNIQUE INDEX api_keys_active_starter_email ON public.api_keys (owner_email)
    WHERE active AND plan = 'starter';

CREATE TABLE public.api_key_monthly_usage (
    api_key_id bigint NOT NULL REFERENCES public.api_keys (id),
    year_month text NOT NULL CHECK (year_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
    PRIMARY KEY (api_key_id, year_month)
);
