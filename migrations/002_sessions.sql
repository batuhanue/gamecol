-- Server-side session revocation; no personal password or raw token is stored.
CREATE TABLE IF NOT EXISTS ludex.sessions(id text PRIMARY KEY,owner_id text NOT NULL,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS sessions_expiration ON ludex.sessions(expires_at);
