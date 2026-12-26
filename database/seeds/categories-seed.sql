-- Seed data for categories.
-- ON CONFLICT (name) DO NOTHING makes this safe to run more than once:
-- categories that already exist are skipped instead of causing errors.

INSERT INTO categories (name) VALUES
    ('Electronics'),
    ('Clothing'),
    ('Documents'),
    ('Books & Stationery'),
    ('Accessories'),
    ('Sports'),
    ('Other')
ON CONFLICT (name) DO NOTHING;
