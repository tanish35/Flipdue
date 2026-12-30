export type SubscriptionStatus = "active" | "trial" | "paused" | "canceled";

export type BillingCycle =
  | "weekly"
  | "biweekly"
  | "monthly"
  | "quarterly"
  | "semiannual"
  | "yearly"
  | "custom";

export type NotificationChannelType = "telegram" | "discord" | "webhook" | "email" | "push";

export type UpcomingSortMode = "date" | "price" | "name";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  baseCurrency: string;
  monthlyBudget: number | null;
  timezone: string;
  reminderHour: number;
  reminderMinute: number;
  icsToken: string;
  upiId: string | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  name: string;
  iconKey: string;
  iconBg: string;
  iconUrl: string | null;
  price: number;
  currency: string;
  billingCycle: BillingCycle;
  intervalDays: number | null;
  nextRenewalDate: string; // YYYY-MM-DD
  anchorDay: number | null; // Preserves original day-of-month (e.g. 31) across Feb clamping
  status: SubscriptionStatus;
  category: string;
  paymentMethod: string;
  reminderDaysBefore: number;
  cancellationDate: string | null; // YYYY-MM-DD — remind to cancel before/on this date
  cancellationDaysBefore: number;
  autoRenew: boolean;
  notes: string;
  tags: string[];
  url: string | null;
  lastPaidDate: string | null; // YYYY-MM-DD
  pausedAt: string | null; // YYYY-MM-DD when paused (renewals before this stay in history)
  resumeDate: string | null; // YYYY-MM-DD optional auto-resume date
  canceledAt: string | null; // YYYY-MM-DD effective cancel date (renewals before this stay in history)
  shares: SubscriptionShare[]; // empty = you pay it all
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionInput {
  name: string;
  iconKey?: string;
  iconBg?: string;
  iconUrl?: string | null;
  price: number;
  currency: string;
  billingCycle: BillingCycle;
  intervalDays?: number | null;
  nextRenewalDate: string;
  status?: SubscriptionStatus;
  pausedAt?: string | null;
  resumeDate?: string | null;
  canceledAt?: string | null;
  category?: string;
  paymentMethod?: string;
  reminderDaysBefore?: number;
  cancellationDate?: string | null;
  cancellationDaysBefore?: number;
  autoRenew?: boolean;
  notes?: string;
  tags?: string[];
  url?: string | null;
  shares?: SubscriptionShare[];
}

export interface SubscriptionShare {
  memberId: string | null; // null = you
  percent: number;
}

export type MemberEmailStatus = "none" | "pending" | "confirmed" | "unsubscribed";

export interface Member {
  id: string;
  name: string;
  color: string;
  email: string | null;
  emailStatus: MemberEmailStatus;
}

export interface Due {
  id: string;
  memberId: string;
  memberName: string;
  ownerName: string;
  subscriptionId: string;
  subscriptionName: string;
  renewalDate: string;
  amount: number;
  currency: string;
  status: "unpaid" | "claimed" | "paid";
  payToken: string;
  canPayByUpi: boolean;
}

export type VaultKind = "passport" | "license" | "vehicle" | "insurance" | "warranty" | "domain" | "other";

/** Something that expires but isn't paid on a cycle. */
export interface VaultItem {
  id: string;
  memberId: string | null; // null = you
  kind: VaultKind;
  title: string;
  expiresOn: string; // YYYY-MM-DD
  repeatMonths: number | null;
  remindDaysBefore: number;
  notes: string;
}

export type VaultInput = Omit<VaultItem, "id">;

export interface Invite {
  memberId: string;
  ownerName: string;
  ownerEmail: string;
}

export interface NotificationChannel {
  id: string;
  userId: string;
  type: NotificationChannelType;
  label: string;
  enabled: boolean;
  config: Record<string, string>;
  hasSecrets: boolean;
  lastTestedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface CalendarOccurrence {
  date: string; // YYYY-MM-DD
  subscription: Subscription;
  isPaid: boolean;
  convertedPrice: number;
}

export interface GroupedDayRenewals {
  date: string; // YYYY-MM-DD
  items: CalendarOccurrence[];
  total: number;
  hasUnpaid: boolean;
  allPaid: boolean;
}

export interface ExchangeRatesPayload {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
}

export interface StatsSummary {
  baseCurrency: string;
  remainingThisMonth: number;
  spentThisMonth: number;
  totalThisMonth: number;
  monthlyNormalized: number;
  yearlyNormalized: number;
  monthlyBudget: number | null;
  budgetUsedPercent: number | null;
  pausedMonthlySavings: number;
  activeCount: number;
  trialCount: number;
  pausedCount: number;
  canceledCount: number;
  byCategory: Array<{ category: string; monthlyAmount: number; count: number; share: number }>;
  byPaymentMethod: Array<{ method: string; monthlyAmount: number; count: number; share: number }>;
}

export interface ServicePreset {
  key: string;
  name: string;
  bg: string;
  fg: string;
  category: string;
  defaultPrice: number;
  currency: string;
  cycle: BillingCycle;
  /** Set for services whose logo is loaded from their website. */
  domain?: string;
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  currency: string;
  members?: Array<{ name: string; color: string; email: string | null }>;
  subscriptions: Array<
    Omit<Subscription, "id" | "userId" | "createdAt" | "updatedAt" | "shares"> & {
      /** Keyed by member name; "You" is the account owner. */
      shares?: Array<{ name: string; percent: number }>;
    }
  >;
}

export interface GoogleCalendarStatus {
  connected: boolean;
  googleEmail: string | null;
  calendarId: string | null;
  calendarSummary: string | null;
  autoSync: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  syncedCount: number;
}

export interface GoogleCalendarSyncResult {
  created: number;
  updated: number;
  deleted: number;
  skipped: number;
  calendarId: string;
  lastSyncedAt: string;
}

export interface CatalogPlanPrice {
  regionCode: string;
  currency: string;
  amount: number;
  priceNote: string;
  verifiedAt: string;
}

export interface ResolvedPlanPrice {
  regionCode: string;
  currency: string;
  amount: number;
  priceNote: string;
  isRegionalMatch: boolean;
}

export interface CatalogPlan {
  id: string;
  serviceSlug: string;
  name: string;
  billingCycle: BillingCycle;
  intervalDays: number | null;
  isPopular: boolean;
  featuresShort: string;
  sortOrder: number;
  prices: CatalogPlanPrice[];
  resolvedPrice: ResolvedPlanPrice | null;
}

export interface CatalogService {
  slug: string;
  name: string;
  iconKey: string;
  iconBg: string;
  domain: string;
  logoUrl: string;
  websiteUrl: string;
  category: string;
  description: string;
  defaultCurrency: string;
  popularity: number;
  aliases: string[];
  hasRegionalPricing: boolean;
  updatedAt: string;
  plans: CatalogPlan[];
}

export interface CatalogResponse {
  region: string;
  currency: string;
  categories: string[];
  updatedAt: string;
  services: CatalogService[];
}
