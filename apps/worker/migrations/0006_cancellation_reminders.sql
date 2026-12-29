-- Cancellation reminders per subscription
ALTER TABLE subscriptions ADD COLUMN cancellation_date TEXT;
ALTER TABLE subscriptions ADD COLUMN cancellation_days_before INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS cancellation_notification_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL REFERENCES notification_channels(id) ON DELETE CASCADE,
  cancellation_date TEXT NOT NULL, -- YYYY-MM-DD
  days_before INTEGER NOT NULL,
  status TEXT NOT NULL, -- queued | sent | failed | skipped
  error_text TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE(subscription_id, channel_id, cancellation_date, days_before)
);
CREATE INDEX IF NOT EXISTS idx_cancel_logs_user ON cancellation_notification_logs(user_id, sent_at);
