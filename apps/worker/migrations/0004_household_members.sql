-- Household members, per-subscription cost shares and member reminder emails
CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL COLLATE NOCASE,
  color TEXT NOT NULL,
  email TEXT,
  email_status TEXT NOT NULL DEFAULT 'none', -- none | pending | confirmed | unsubscribed
  confirm_token_hash TEXT,
  confirm_expires_at INTEGER,
  unsubscribe_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_members_confirm ON members(confirm_token_hash);

-- member_id NULL is the account owner. No rows for a subscription = the owner pays it all.
CREATE TABLE IF NOT EXISTS subscription_shares (
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  member_id TEXT REFERENCES members(id) ON DELETE CASCADE,
  percent REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shares_sub ON subscription_shares(subscription_id);
CREATE INDEX IF NOT EXISTS idx_shares_member ON subscription_shares(member_id);

CREATE TABLE IF NOT EXISTS member_notification_logs (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  renewal_date TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  status TEXT NOT NULL, -- sent | failed
  error_text TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE(member_id, subscription_id, renewal_date, days_before)
);

-- One row per confirmation email sent, for rate limiting
CREATE TABLE IF NOT EXISTS member_confirm_sends (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email_hash TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_confirm_sends ON member_confirm_sends(sent_at);

CREATE TABLE IF NOT EXISTS email_suppressions (
  email_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
