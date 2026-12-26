-- Categories table (PostgreSQL)
-- name UNIQUE prevents duplicate categories and creates a unique index automatically.

CREATE TABLE IF NOT EXISTS categories (
    category_id SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE
);
