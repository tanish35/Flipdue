export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  REMINDERS: Queue;
  APP_ORIGIN: string;
  APP_NAME?: string;
  NATIVE_REDIRECT_SCHEMES?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  ENCRYPTION_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

export interface UserRow {
  id: string;
  google_sub: string;
  email: string;
  name: string;
  avatar_url: string | null;
  base_currency: string;
  monthly_budget: number | null;
  timezone: string;
  reminder_hour: number;
  reminder_minute: number;
  ics_token: string;
  upi_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  icon_key: string;
  icon_bg: string;
  icon_url: string | null;
  price: number;
  currency: string;
  billing_cycle: string;
  interval_days: number | null;
  next_renewal_date: string;
  anchor_day: number | null;
  status: string;
  category: string;
  payment_method: string;
  reminder_days_before: number;
  cancellation_date: string | null;
  cancellation_days_before: number;
  auto_renew: number;
  notes: string;
  tags_json: string;
  url: string | null;
  last_paid_date: string | null;
  paused_at: string | null;
  resume_date: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemberRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  email: string | null;
  email_status: string;
  confirm_token_hash: string | null;
  confirm_expires_at: number | null;
  unsubscribe_token: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationChannelRow {
  id: string;
  user_id: string;
  type: string;
  label: string;
  enabled: number;
  config_json: string;
  secret_enc: string | null;
  last_tested_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface VaultRow {
  id: string;
  user_id: string;
  member_id: string | null;
  kind: string;
  title: string;
  expires_on: string;
  repeat_months: number | null;
  remind_days_before: number;
  notes: string;
  created_at: string;
  updated_at: string;
}
