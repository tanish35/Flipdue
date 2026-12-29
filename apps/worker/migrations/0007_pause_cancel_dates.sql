-- Track pause and soft-cancel effective dates so billing history stays visible
ALTER TABLE subscriptions ADD COLUMN paused_at TEXT;
ALTER TABLE subscriptions ADD COLUMN resume_date TEXT;
ALTER TABLE subscriptions ADD COLUMN canceled_at TEXT;
