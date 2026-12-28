-- What members owe for each renewal, and the owner's UPI ID to pay it to
ALTER TABLE users ADD COLUMN upi_id TEXT;

CREATE TABLE IF NOT EXISTS member_dues (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  renewal_date TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid', -- unpaid | claimed | paid
  pay_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(member_id, subscription_id, renewal_date)
);
CREATE INDEX IF NOT EXISTS idx_members_email ON members(email);
