-- Items table (PostgreSQL): both lost and found listings.
-- user_id and category_id are foreign keys referencing users and categories.
-- PostgreSQL does not index foreign keys automatically, so explicit
-- indexes are added for filtering by user and by category.

CREATE TABLE IF NOT EXISTS items (
    item_id     SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users (user_id),
    category_id INTEGER NOT NULL REFERENCES categories (category_id),
    item_type   VARCHAR(10)  NOT NULL CHECK (item_type IN ('lost', 'found')),
    title       VARCHAR(150) NOT NULL,
    description TEXT         NOT NULL,
    location    VARCHAR(255) NOT NULL,
    event_date  DATE         NOT NULL,
    image_url   TEXT,
    status      VARCHAR(20)  NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'claimed', 'resolved', 'removed')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_user_id ON items (user_id);
CREATE INDEX IF NOT EXISTS idx_items_category_id ON items (category_id);
