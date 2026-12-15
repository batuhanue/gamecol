-- Shared, non-personal discovery cache: shelf pages, taxonomy, catalogue
-- pages. Optional: the app runs without it and falls back to memory.
CREATE TABLE IF NOT EXISTS ludex.discovery_cache(key text PRIMARY KEY, payload jsonb NOT NULL, fresh_until timestamptz NOT NULL, stale_until timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS discovery_cache_stale ON ludex.discovery_cache(stale_until);
