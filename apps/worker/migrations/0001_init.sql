-- Cadence Renewal Tracker — Cloudflare D1 Initial Schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar_url TEXT,
  base_currency TEXT NOT NULL DEFAULT 'USD',
  monthly_budget REAL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  reminder_hour INTEGER NOT NULL DEFAULT 9,
  reminder_minute INTEGER NOT NULL DEFAULT 0,
  ics_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_type TEXT NOT NULL DEFAULT 'web', -- web | native
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS oauth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon_key TEXT NOT NULL DEFAULT 'generic',
  icon_bg TEXT NOT NULL DEFAULT '#27272A',
  icon_url TEXT,
  price REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  interval_days INTEGER,
  next_renewal_date TEXT NOT NULL, -- YYYY-MM-DD
  anchor_day INTEGER,
  status TEXT NOT NULL DEFAULT 'active', -- active | trial | paused | canceled
  category TEXT NOT NULL DEFAULT 'Other',
  payment_method TEXT NOT NULL DEFAULT 'Credit Card',
  reminder_days_before INTEGER NOT NULL DEFAULT 2,
  auto_renew INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  url TEXT,
  last_paid_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subs_user_date ON subscriptions(user_id, next_renewal_date);
CREATE INDEX IF NOT EXISTS idx_subs_user_status ON subscriptions(user_id, status);

CREATE TABLE IF NOT EXISTS notification_channels (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- telegram | discord | webhook | email
  label TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  config_json TEXT NOT NULL DEFAULT '{}',
  secret_enc TEXT, -- encrypted JSON for sensitive keys (botToken, webhookUrl, apiKey)
  last_tested_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notification_channels(user_id);

CREATE TABLE IF NOT EXISTS notification_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL REFERENCES notification_channels(id) ON DELETE CASCADE,
  renewal_date TEXT NOT NULL, -- YYYY-MM-DD
  days_before INTEGER NOT NULL,
  status TEXT NOT NULL, -- sent | failed
  error_text TEXT,
  sent_at TEXT NOT NULL,
  UNIQUE(subscription_id, channel_id, renewal_date, days_before)
);
CREATE INDEX IF NOT EXISTS idx_notif_logs_user ON notification_logs(user_id, sent_at);

CREATE TABLE IF NOT EXISTS exchange_rates (
  base TEXT PRIMARY KEY,
  rates_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
