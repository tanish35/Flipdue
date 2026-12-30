import { Platform } from "react-native";
import type {
  CatalogResponse,
  CatalogService,
  Due,
  Invite,
  ExchangeRatesPayload,
  GoogleCalendarStatus,
  GoogleCalendarSyncResult,
  ExportBundle,
  Member,
  NotificationChannel,
  Subscription,
  SubscriptionInput,
  UserProfile,
  VaultInput,
  VaultItem,
} from "@cadence/shared";
import { getStoredToken, isTauriEnvironment, setStoredToken, usesBearerAuth } from "./storage";

// EXPO_PUBLIC_API_URL points a test build at another server.
export const DEFAULT_PRODUCTION_ORIGIN = process.env.EXPO_PUBLIC_API_URL || "https://flipdue.xyz";

export function getApiBaseUrl(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    if (isTauriEnvironment()) return DEFAULT_PRODUCTION_ORIGIN;
    // Same-origin when served from Cloudflare Worker or local proxy
    if (window.location.origin.startsWith("http://localhost:8081") || window.location.origin.startsWith("http://localhost:19006")) {
      return DEFAULT_PRODUCTION_ORIGIN;
    }
    return window.location.origin;
  }
  return DEFAULT_PRODUCTION_ORIGIN;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = getApiBaseUrl();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init.body ? { "Content-Type": "application/json" } : {}),
    ...((init.headers as Record<string, string>) ?? {}),
  };

  if (usesBearerAuth()) {
    const token = await getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: usesBearerAuth() ? "omit" : "include",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = "error";
    try {
      const data = (await res.json()) as { error?: string; code?: string };
      if (data.error) message = data.error;
      if (data.code) code = data.code;
    } catch {
      // Ignore parse error
    }
    throw new ApiError(res.status, message, code);
  }

  return (await res.json()) as T;
}

export interface DuesResponse {
  /** What your members owe you. */
  owed: Due[];
  /** What you owe in other people's households. */
  mine: Due[];
  invites: Invite[];
}

export const api = {
  authStatus: () =>
    request<{ configured: boolean; callbackUrl: string; googleClientId?: string | null; vapidPublicKey?: string | null }>(
      "/api/auth/status",
    ),
  signInWithGoogleIdToken: async (idToken: string) => {
    const data = await request<{ token: string; user: UserProfile }>("/api/auth/google/native", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
    await setStoredToken(data.token);
    return data.user;
  },
  exchangeNativeCode: async (code: string) => {
    const data = await request<{ token: string; user: UserProfile }>("/api/auth/exchange", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    await setStoredToken(data.token);
    return data.user;
  },
  logout: async () => {
    try {
      await request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    } finally {
      await setStoredToken(null);
    }
  },
  me: () => request<{ user: UserProfile; rates: ExchangeRatesPayload }>("/api/me"),
  updateSettings: (patch: {
    baseCurrency?: string;
    monthlyBudget?: number | null;
    timezone?: string;
    reminderHour?: number;
    reminderMinute?: number;
    regenerateIcsToken?: boolean;
    upiId?: string | null;
  }) =>
    request<{ user: UserProfile }>("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  listSubscriptions: () => request<{ subscriptions: Subscription[] }>("/api/subscriptions"),
  createSubscription: (input: SubscriptionInput) =>
    request<{ subscription: Subscription }>("/api/subscriptions", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateSubscription: (id: string, input: Partial<SubscriptionInput>) =>
    request<{ subscription: Subscription }>(`/api/subscriptions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  markPaid: (id: string, paidDate?: string) =>
    request<{ subscription: Subscription }>(`/api/subscriptions/${id}/pay`, {
      method: "POST",
      body: JSON.stringify({ paidDate }),
    }),
  deleteSubscription: (id: string) =>
    request<{ ok: boolean }>(`/api/subscriptions/${id}`, { method: "DELETE" }),
  importSubscriptions: (subscriptions: unknown[], members?: ExportBundle["members"]) =>
    request<{ imported: number; skipped: Array<{ index: number; reason: string }> }>("/api/subscriptions/import", {
      method: "POST",
      body: JSON.stringify({ subscriptions, members }),
    }),
  listMembers: () => request<{ members: Member[]; emailAvailable: boolean }>("/api/members"),
  createMember: (input: { name: string; email?: string | null }) =>
    request<{ member: Member; emailError: string | null }>("/api/members", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateMember: (id: string, patch: { name?: string; email?: string | null }) =>
    request<{ member: Member; emailError: string | null }>(`/api/members/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  resendConfirmation: (id: string) =>
    request<{ member: Member; emailError: string | null }>(`/api/members/${id}/resend-confirmation`, { method: "POST" }),
  deleteMember: (id: string) => request<{ ok: boolean }>(`/api/members/${id}`, { method: "DELETE" }),
  listVault: () => request<{ items: VaultItem[] }>("/api/vault"),
  createVault: (input: VaultInput) =>
    request<{ item: VaultItem }>("/api/vault", { method: "POST", body: JSON.stringify(input) }),
  updateVault: (id: string, input: Partial<VaultInput>) =>
    request<{ item: VaultItem }>(`/api/vault/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  deleteVault: (id: string) => request<{ ok: boolean }>(`/api/vault/${id}`, { method: "DELETE" }),
  renewVault: (id: string, expiresOn?: string) =>
    request<{ item: VaultItem }>(`/api/vault/${id}/renewed`, { method: "POST", body: JSON.stringify({ expiresOn }) }),
  listDues: () => request<DuesResponse>("/api/dues"),
  updateDue: (id: string, status: "paid" | "unpaid") =>
    request<{ ok: boolean }>(`/api/dues/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  markSharePaid: (subscriptionId: string, memberId: string) =>
    request<{ ok: boolean }>("/api/dues", { method: "POST", body: JSON.stringify({ subscriptionId, memberId }) }),
  claimDue: (id: string) => request<{ ok: boolean }>(`/api/dues/${id}/claim`, { method: "POST" }),
  respondInvite: (memberId: string, accept: boolean) =>
    request<{ ok: boolean }>(`/api/invites/${memberId}`, { method: "POST", body: JSON.stringify({ accept }) }),
  payUrl: (token: string) => `${getApiBaseUrl()}/api/pay/${token}`,
  exportUrl: (format: "json" | "csv") => `${getApiBaseUrl()}/api/subscriptions/export?format=${format}`,
  icsUrl: (token: string, subId?: string) =>
    subId ? `${getApiBaseUrl()}/calendar/${token}/${subId}.ics` : `${getApiBaseUrl()}/calendar/${token}.ics`,
  listChannels: () => request<{ channels: NotificationChannel[] }>("/api/notifications"),
  createChannel: (payload: {
    type: NotificationChannel["type"];
    label: string;
    config: Record<string, string>;
    secrets: Record<string, string>;
  }) =>
    request<{ channel: NotificationChannel }>("/api/notifications", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  toggleChannel: (id: string, enabled: boolean) =>
    request<{ ok: boolean; enabled: boolean }>(`/api/notifications/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ enabled }),
    }),
  deleteChannel: (id: string) => request<{ ok: boolean }>(`/api/notifications/${id}`, { method: "DELETE" }),
  testChannel: (id: string) => request<{ ok: boolean }>(`/api/notifications/${id}/test`, { method: "POST" }),
  gcalStatus: () => request<GoogleCalendarStatus>("/api/integrations/google-calendar"),
  gcalStart: (mode: "web" | "native", redirectUri?: string) =>
    request<{ authUrl: string }>("/api/integrations/google-calendar/start", {
      method: "POST",
      body: JSON.stringify({ mode, redirectUri }),
    }),
  gcalSync: () => request<GoogleCalendarSyncResult>("/api/integrations/google-calendar/sync", { method: "POST" }),
  gcalSetAutoSync: (autoSync: boolean) =>
    request<{ ok: boolean; autoSync: boolean }>("/api/integrations/google-calendar", {
      method: "PATCH",
      body: JSON.stringify({ autoSync }),
    }),
  gcalDisconnect: (deleteCalendar = false) =>
    request<{ ok: boolean }>(`/api/integrations/google-calendar?deleteCalendar=${deleteCalendar ? "true" : "false"}`, {
      method: "DELETE",
    }),
  getCatalog: (params?: { q?: string; category?: string; region?: string; currency?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.category) qs.set("category", params.category);
    if (params?.region) qs.set("region", params.region);
    if (params?.currency) qs.set("currency", params.currency);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<CatalogResponse>(`/api/catalog${suffix}`);
  },
  getCatalogService: (slug: string, params?: { region?: string; currency?: string }) => {
    const qs = new URLSearchParams();
    if (params?.region) qs.set("region", params.region);
    if (params?.currency) qs.set("currency", params.currency);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ service: CatalogService }>(`/api/catalog/${encodeURIComponent(slug)}${suffix}`);
  },
};
