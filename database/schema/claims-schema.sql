-- Claims table (PostgreSQL): requests to claim a lost/found item.
-- item_id references the claimed item; claimant_id references the claiming user.
-- PostgreSQL does not index foreign keys automatically, so explicit
-- indexes are added for finding claims by item and by claimant.

CREATE TABLE IF NOT EXISTS claims (
    claim_id    SERIAL PRIMARY KEY,
    item_id     INTEGER     NOT NULL REFERENCES items (item_id),
    claimant_id INTEGER     NOT NULL REFERENCES users (user_id),
    status      VARCHAR(20) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected')),
    message     TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claims_item_id ON claims (item_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant_id ON claims (claimant_id);
