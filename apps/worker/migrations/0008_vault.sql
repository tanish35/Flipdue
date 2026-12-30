-- Things that expire (passport, licence, warranty...), and their reminder history
CREATE TABLE IF NOT EXISTS vault_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  member_id TEXT REFERENCES members(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  expires_on TEXT NOT NULL,
  repeat_months INTEGER,
  remind_days_before INTEGER NOT NULL DEFAULT 30,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vault_user ON vault_items(user_id, expires_on);

CREATE TABLE IF NOT EXISTS vault_notification_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES vault_items(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL REFERENCES notification_channels(id) ON DELETE CASCADE,
  expires_on TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  status TEXT NOT NULL,
  error_text TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE (item_id, channel_id, expires_on, days_before)
);

-- The same, for emails to the household member an item belongs to
CREATE TABLE IF NOT EXISTS vault_member_logs (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES vault_items(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  expires_on TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  status TEXT NOT NULL,
  error_text TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE (item_id, member_id, expires_on, days_before)
);
