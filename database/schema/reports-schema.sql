-- Reports table (PostgreSQL): listings flagged as suspicious or inappropriate.
-- item_id references the flagged item; reporter_id references the flagging user;
-- reviewed_by references the admin who handled the report.
-- PostgreSQL does not index foreign keys automatically, so explicit
-- indexes are added for finding reports by item, by reporter, and by status.

CREATE TABLE IF NOT EXISTS reports (
    report_id   SERIAL PRIMARY KEY,
    item_id     INTEGER     NOT NULL REFERENCES items (item_id),
    reporter_id INTEGER     NOT NULL REFERENCES users (user_id),
    reason      TEXT        NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'resolved', 'dismissed')),
    reviewed_by INTEGER     REFERENCES users (user_id),
    reviewed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_item_id ON reports (item_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);
