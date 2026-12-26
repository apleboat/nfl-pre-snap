-- Keep import metadata separate from the 26 source tables.
CREATE TABLE public.catalog_imports (
    dataset text PRIMARY KEY,
    row_count bigint NOT NULL CHECK (row_count > 0),
    completed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    method text NOT NULL CHECK (method IN ('bootstrap', 'refresh', 'verified-existing'))
);
