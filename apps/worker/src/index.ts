import {
  getSessionUser,
  handleAuthCallback,
  handleAuthExchange,
  handleAuthGoogleNative,
  handleAuthStart,
  handleAuthStatus,
  handleLogout,
  mapUser,
} from "./auth.ts";
import { handleGetCatalogService, handleListCatalog } from "./catalog.ts";
import { consumeReminders, type ReminderJob } from "./delivery.ts";
import { apiError, corsHeaders, json } from "./http.ts";
import {
  handleGcalDisconnect,
  handleGcalStart,
  handleGcalStatus,
  handleGcalSync,
  handleGcalUpdate,
  scheduleAutoSyncIfConnected,
} from "./google-calendar.ts";
import {
  handleClaimDue,
  handleListDues,
  handleMarkSharePaid,
  handlePayPage,
  handlePayQr,
  handleRespondInvite,
  handleUpdateDue,
} from "./dues.ts";
import { handleIcsFeed } from "./ics.ts";
import { handleConfirmPage, handleUnsubscribePage } from "./memberEmails.ts";
import {
  handleCreateMember,
  handleDeleteMember,
  handleListMembers,
  handleResendConfirmation,
  handleUpdateMember,
} from "./members.ts";
import { getExchangeRates } from "./rates.ts";
import { runScheduledReminders } from "./reminders.ts";
import {
  handleCreateChannel,
  handleDeleteChannel,
  handleListChannels,
  handleTestChannel,
  handleToggleChannel,
  handleUpdateSettings,
} from "./settings.ts";
import {
  handleCreateSubscription,
  handleDeleteSubscription,
  handleExportSubscriptions,
  handleImportSubscriptions,
  handleListSubscriptions,
  handleMarkPaid,
  handleUpdateSubscription,
} from "./subscriptions.ts";
import type { Env } from "./types.ts";
import {
  handleCreateVault,
  handleDeleteVault,
  handleListVault,
  handleRenewVault,
  handleUpdateVault,
} from "./vault.ts";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    // CORS preflight
    if (method === "OPTIONS" && pathname.startsWith("/api/")) {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    // Public ICS calendar feeds: /calendar/:token.ics or /calendar/:token/:subId.ics
    const icsMatch = /^\/calendar\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9-]+))?\.ics$/.exec(pathname);
    if (icsMatch && method === "GET") {
      return handleIcsFeed(request, env, icsMatch[1]!, icsMatch[2]);
    }

    // API Routes
    if (pathname.startsWith("/api/")) {
      try {
        if (pathname === "/api/health" && method === "GET") {
          return json({ ok: true, service: "cadence-renewals" }, {}, request, env);
        }

        // Public Subscription Catalog (prefilled plans, logos & regional prices)
        if (pathname === "/api/catalog" && method === "GET") {
          return handleListCatalog(request, env);
        }
        const catalogSlugMatch = /^\/api\/catalog\/([a-z0-9-]+)$/.exec(pathname);
        if (catalogSlugMatch && method === "GET") {
          return handleGetCatalogService(request, env, catalogSlugMatch[1]!);
        }

        // Public Auth Routes
        if (pathname === "/api/auth/status" && method === "GET") {
          return handleAuthStatus(request, env);
        }
        if (pathname === "/api/auth/google" && method === "GET") {
          return handleAuthStart(request, env);
        }
        if (pathname === "/api/auth/callback" && method === "GET") {
          return handleAuthCallback(request, env);
        }
        if (pathname === "/api/auth/exchange" && method === "POST") {
          return handleAuthExchange(request, env);
        }
        if (pathname === "/api/auth/google/native" && method === "POST") {
          return handleAuthGoogleNative(request, env);
        }
        if (pathname === "/api/auth/logout" && method === "POST") {
          return handleLogout(request, env);
        }

        // Household member email links (public, keyed by token)
        if (pathname === "/api/members/confirm" && (method === "GET" || method === "POST")) {
          return handleConfirmPage(request, env);
        }
        if (pathname === "/api/members/unsubscribe" && (method === "GET" || method === "POST")) {
          return handleUnsubscribePage(request, env);
        }

        // Payment page and QR for one member due (public, keyed by token)
        const payMatch = /^\/api\/pay\/([A-Za-z0-9_-]+)(\/qr\.png)?$/.exec(pathname);
        if (payMatch && payMatch[2] && method === "GET") {
          return handlePayQr(env, payMatch[1]!);
        }
        if (payMatch && !payMatch[2] && (method === "GET" || method === "POST")) {
          return handlePayPage(request, env, payMatch[1]!);
        }

        // Authenticated Routes
        const user = await getSessionUser(request, env);
        if (!user) {
          return apiError(401, "Authentication required", "unauthorized", request, env);
        }

        if (pathname === "/api/me" && method === "GET") {
          const rates = await getExchangeRates(env);
          return json({ user: mapUser(user), rates }, {}, request, env);
        }

        if (pathname === "/api/settings" && (method === "PATCH" || method === "PUT")) {
          return handleUpdateSettings(request, env, user);
        }

        if (pathname === "/api/rates" && method === "GET") {
          const rates = await getExchangeRates(env);
          return json({ rates }, {}, request, env);
        }

        if (pathname === "/api/subscriptions" && method === "GET") {
          return handleListSubscriptions(request, env, user);
        }
        if (pathname === "/api/subscriptions" && method === "POST") {
          const res = await handleCreateSubscription(request, env, user);
          if (res.ok) scheduleAutoSyncIfConnected(env, user, ctx);
          return res;
        }
        if (pathname === "/api/subscriptions/export" && method === "GET") {
          return handleExportSubscriptions(request, env, user);
        }
        if (pathname === "/api/subscriptions/import" && method === "POST") {
          const res = await handleImportSubscriptions(request, env, user);
          if (res.ok) scheduleAutoSyncIfConnected(env, user, ctx);
          return res;
        }

        const subMatch = /^\/api\/subscriptions\/([A-Za-z0-9-]+)$/.exec(pathname);
        if (subMatch) {
          const subId = subMatch[1]!;
          if (method === "PATCH" || method === "PUT") {
            const res = await handleUpdateSubscription(request, env, user, subId);
            if (res.ok) scheduleAutoSyncIfConnected(env, user, ctx);
            return res;
          }
          if (method === "DELETE") {
            const res = await handleDeleteSubscription(request, env, user, subId);
            if (res.ok) scheduleAutoSyncIfConnected(env, user, ctx);
            return res;
          }
        }

        const paidMatch = /^\/api\/subscriptions\/([A-Za-z0-9-]+)\/pay$/.exec(pathname);
        if (paidMatch && method === "POST") {
          const res = await handleMarkPaid(request, env, user, paidMatch[1]!);
          if (res.ok) scheduleAutoSyncIfConnected(env, user, ctx);
          return res;
        }

        if (pathname === "/api/vault" && method === "GET") {
          return handleListVault(request, env, user);
        }
        if (pathname === "/api/vault" && method === "POST") {
          return handleCreateVault(request, env, user);
        }
        const vaultMatch = /^\/api\/vault\/([A-Za-z0-9-]+)(\/renewed)?$/.exec(pathname);
        if (vaultMatch && vaultMatch[2] && method === "POST") {
          return handleRenewVault(request, env, user, vaultMatch[1]!);
        }
        if (vaultMatch && !vaultMatch[2]) {
          if (method === "PATCH") return handleUpdateVault(request, env, user, vaultMatch[1]!);
          if (method === "DELETE") return handleDeleteVault(request, env, user, vaultMatch[1]!);
        }

        if (pathname === "/api/members" && method === "GET") {
          return handleListMembers(request, env, user);
        }
        if (pathname === "/api/members" && method === "POST") {
          return handleCreateMember(request, env, user);
        }
        const memberMatch = /^\/api\/members\/([A-Za-z0-9-]+)$/.exec(pathname);
        if (memberMatch) {
          if (method === "PATCH") return handleUpdateMember(request, env, user, memberMatch[1]!);
          if (method === "DELETE") return handleDeleteMember(request, env, user, memberMatch[1]!);
        }
        const resendMatch = /^\/api\/members\/([A-Za-z0-9-]+)\/resend-confirmation$/.exec(pathname);
        if (resendMatch && method === "POST") {
          return handleResendConfirmation(request, env, user, resendMatch[1]!);
        }

        if (pathname === "/api/dues" && method === "GET") {
          return handleListDues(request, env, user);
        }
        if (pathname === "/api/dues" && method === "POST") {
          return handleMarkSharePaid(request, env, user);
        }
        const dueMatch = /^\/api\/dues\/([A-Za-z0-9-]+)(\/claim)?$/.exec(pathname);
        if (dueMatch && dueMatch[2] && method === "POST") {
          return handleClaimDue(request, env, user, dueMatch[1]!);
        }
        if (dueMatch && !dueMatch[2] && method === "PATCH") {
          return handleUpdateDue(request, env, user, dueMatch[1]!);
        }
        const inviteMatch = /^\/api\/invites\/([A-Za-z0-9-]+)$/.exec(pathname);
        if (inviteMatch && method === "POST") {
          return handleRespondInvite(request, env, user, inviteMatch[1]!);
        }

        // Google Calendar direct sync integration
        if (pathname === "/api/integrations/google-calendar" && method === "GET") {
          return handleGcalStatus(request, env, user);
        }
        if (pathname === "/api/integrations/google-calendar" && method === "PATCH") {
          return handleGcalUpdate(request, env, user);
        }
        if (pathname === "/api/integrations/google-calendar" && method === "DELETE") {
          return handleGcalDisconnect(request, env, user);
        }
        if (pathname === "/api/integrations/google-calendar/start" && method === "POST") {
          return handleGcalStart(request, env, user);
        }
        if (pathname === "/api/integrations/google-calendar/sync" && method === "POST") {
          return handleGcalSync(request, env, user);
        }

        // Notification Channels
        if (pathname === "/api/notifications" && method === "GET") {
          return handleListChannels(request, env, user);
        }
        if (pathname === "/api/notifications" && method === "POST") {
          return handleCreateChannel(request, env, user);
        }

        const chMatch = /^\/api\/notifications\/([A-Za-z0-9-]+)$/.exec(pathname);
        if (chMatch) {
          const chId = chMatch[1]!;
          if (method === "PATCH") return handleToggleChannel(request, env, user, chId);
          if (method === "DELETE") return handleDeleteChannel(request, env, user, chId);
        }

        const testMatch = /^\/api\/notifications\/([A-Za-z0-9-]+)\/test$/.exec(pathname);
        if (testMatch && method === "POST") {
          return handleTestChannel(request, env, user, testMatch[1]!);
        }

        return apiError(404, "Route not found", "not_found", request, env);
      } catch (err) {
        console.error("Worker API error:", err instanceof Error ? err.stack ?? err.message : err);
        return apiError(500, "Internal server error", "internal_error", request, env);
      }
    }

    // Serve static Expo Web SPA assets
    return env.ASSETS.fetch(request);
  },

  async queue(batch: MessageBatch<ReminderJob>, env: Env): Promise<void> {
    await consumeReminders(batch, env);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      runScheduledReminders(env, new Date()).then((summary) => {
        console.log("Scheduled reminder run:", JSON.stringify(summary));
      }),
    );
  },
};
