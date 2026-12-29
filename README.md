<div align="center">

# Flipdue

**Every renewal, before it hits.**

A tactile desk-calendar subscription & renewal tracker with a physical flipbook calendar, `.ics` calendar feed, timezone-aware reminders, and 12-month cashflow insights — hosted **100% free** on Cloudflare Workers + D1.

<a href="https://peerlist.io/tanish34/project/flipdue--every-renewal-before-it-hits" target="_blank" rel="noreferrer"><img src="https://peerlist.io/api/v1/projects/embed/PRJHLKL8LGL7DQNN7IPQBKGGQQPDEK?showUpvote=true&theme=dark" alt="Flipdue — Every renewal, before it hits." height="72" /></a>

[![Live Demo](https://img.shields.io/badge/Live-flipdue.xyz-18181B?style=flat-square)](https://flipdue.xyz)
[![Launch Film](https://img.shields.io/badge/Watch-49s%20Launch%20Video-16A34A?style=flat-square)](https://flipdue.xyz/flipdue-launch.mp4)
[![Release](https://img.shields.io/github/v/release/tanish35/Flipdue?style=flat-square&color=16A34A)](https://github.com/tanish35/Flipdue/releases/latest)
[![Cloudflare Free Tier](https://img.shields.io/badge/Cloudflare-Free%20Tier-F38020?style=flat-square)](https://developers.cloudflare.com/workers/)
[![Cross-Platform](https://img.shields.io/badge/Web%20%7C%20macOS%20%7C%20Windows%20%7C%20Android%20%7C%20iOS-0F172A?style=flat-square)](#-downloads)

<a href="https://flipdue.xyz/flipdue-launch.mp4"><img src="docs/flipdue-preview.gif" alt="Flipdue launch video preview: forgotten charges pile up, one shared screenshot adds them all, and a free trial is cancelled in time" width="720" /></a>

**[▶ Watch the full video with sound](https://flipdue.xyz/flipdue-launch.mp4)** (49 seconds)

</div>

---

## Features

- **Tactile Flipbook Calendar** — Spiral-bound desk calendar with 12 metallic SVG rings, stacked paper edges, paid checkmark badges, fanned icon stacks for multi-renewal days, and a spring-animated notched popover that flips automatically on top rows.
- **Google Calendar Sync**: Press **Connect** in Settings to sync renewals into a dedicated `Flipdue Renewals` calendar (`calendar.app.created` scope, so your other calendars are never touched). Or copy your private `.ics` link into Google Calendar, Apple Calendar, or Outlook.
- **12-Month Cashflow & Budget Insights** — Monthly/yearly burn switcher, daily cost chip, paid-vs-remaining progress bar, circular budget pacing gauge, paused savings, interactive category donut ring, 12-month spike forecast bar chart, and payment method breakdown.
- **Timezone-Aware Reminders** — Cloudflare Cron Trigger runs every minute, so reminders go out at any time you pick, in any timezone, sending through Cloudflare Queues with retries (create it once with `npx wrangler queues create flipdue-reminders`), and idempotent delivery logs across **Telegram**, **Discord**, **Email (Resend)**, and custom **Webhooks**.
- **Browser Push** — Reminders arrive with Flipdue closed. Generate a VAPID key pair once (`npx web-push generate-vapid-keys`) and store it with `wrangler secret put VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.
- **Android Google Sign-In** — Uses the phone's account sheet. It needs an *Android* OAuth client (package `com.cadence.renewals` and your signing key's SHA-1) in the same Google Cloud project as the web client.
- **50+ Crisp Brand Logos** — Built-in searchable vector icons (Spotify, Netflix, Claude, Cursor, Figma, Notion, AWS, Cloudflare, Linear, Disney+, and more).
- **Multi-Currency Live FX** — Automatic daily exchange-rate caching in D1 (`open.er-api.com`) with safe static fallbacks.
- **`.ics` Calendar Feed & Portable Backups** — Read-only tokenized `.ics` feed for Apple Calendar / Outlook / Google Calendar, plus JSON & CSV export and JSON import.
- **Household Members** — Assign each subscription to a person or split it by percentage, filter the calendar by person, see each member's monthly total, and send opt-in reminder emails with their share. Add a UPI ID and members get a QR code for their share; they mark it paid, you confirm.
- **Multi-User Isolation** — Google OAuth 2.0 (PKCE + nonce + JWKS verification) with strict per-user D1 scoping and AES-GCM encrypted refresh tokens / notification secrets.

---

## Downloads

Grab the latest installers from **[GitHub Releases](https://github.com/tanish35/Flipdue/releases/latest)**. The installed apps update themselves.

| Platform | File | Notes |
| --- | --- | --- |
| **Web** | [flipdue.xyz](https://flipdue.xyz) | Live hosted app |
| **Launch Video** | [flipdue-launch.mp4](https://flipdue.xyz/flipdue-launch.mp4) | 49-second 1080p narrated launch film |
| **Android** | `Flipdue-arm64.apk` | Most phones. `Flipdue-armv7.apk` for older 32-bit phones, `Flipdue-universal.apk` for either. [Add to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/tanish35/Flipdue) to get updates from these releases. |
| **macOS (Apple silicon)** | `Flipdue.dmg` | Ad-hoc signed. If macOS blocks the first launch, run `xattr -cr /Applications/Flipdue.app`. |
| **Windows (x64)** | `Flipdue-setup.exe` or `Flipdue.msi` | |
| **iOS** | Coming soon | |

To cut a release, see [`scripts/release.sh`](scripts/release.sh).

### Homebrew (macOS)

A ready-to-use cask formula is included at [`packaging/homebrew/flipdue.rb`](packaging/homebrew/flipdue.rb) with the exact DMG SHA-256 checksum. Once mirrored in a tap repo (e.g. `tanish35/homebrew-tap`):

```bash
brew install --cask tanish35/tap/flipdue
```

> **Note on macOS signing:** Apple Developer ID signing and notarization require a paid $99/yr Apple Developer Program membership. Free releases are ad-hoc signed with hardened runtime.

---

## Project Structure

```text
Flipdue/
├── packages/
│   └── shared/              # Shared TypeScript types, billing/date math, currency FX, 50+ brand catalog & tests
├── apps/
│   ├── worker/              # Cloudflare Worker API, Google OAuth PKCE, Google Calendar sync, .ics feed, Cron reminders
│   │   ├── migrations/      # D1 SQLite migrations (0001_init.sql, 0002_google_calendar.sql)
│   │   └── src/
│   ├── app/                 # Universal Expo app (Web, iOS, Android) + hosted launch video
│   │   ├── assets/          # App icon SVG/PNG
│   │   ├── public/          # Optimized flipdue-launch.mp4 & poster served on the web
│   │   └── src/components/  # SpiralCalendar, TurningPage, DayPopover, StatsView, SettingsView, LoginScreen, BrandIcon
│   └── desktop/             # Tauri v2 standalone native wrapper (macOS & Windows)
│       └── src-tauri/
├── promo-video/             # Remotion 1080p launch video source, storyboard, OpenRouter TTS script & SFX
├── packaging/
│   └── homebrew/flipdue.rb  # Homebrew Cask formula
├── .github/workflows/
│   └── release.yml          # Multi-platform release build matrix
├── wrangler.jsonc           # Cloudflare Workers + Static Assets + D1 + Cron config
└── pnpm-workspace.yaml
```

---

## Self-Hosting on Cloudflare (100% Free Tier)

Flipdue uses **only** Cloudflare's free, no-credit-card-required services:
- **Workers + Static Assets** (`100k req/day`, unlimited static bandwidth)
- **D1 Database** (`5 GB` storage, `5M reads/day`, `100k writes/day`)
- **Cron Trigger** (`*/15 * * * *`)
- No R2, no Queues, no paid add-ons.

### 1. Clone & install

```bash
git clone https://github.com/tanish35/Flipdue.git
cd Flipdue
pnpm install
```

### 2. Create your D1 database

```bash
npx wrangler login
npx wrangler d1 create flipdue
```

Copy the returned `database_id` into `wrangler.jsonc`, and update `APP_ORIGIN` to your own `https://<worker>.<subdomain>.workers.dev` URL (or your custom domain like `https://flipdue.xyz`), plus `DEFAULT_PRODUCTION_ORIGIN` in `apps/app/src/lib/api.ts` for native/desktop builds.

### 3. Apply D1 migrations

```bash
pnpm db:migrate:remote
```

### 4. Configure Google OAuth & Google Calendar API

1. Create a **Google Cloud project** and configure **Google Auth Platform** (OAuth consent screen).
2. Enable the **Google Calendar API** under **APIs & Services → Library** (needed for Google Calendar auto-sync).
3. Under **Data Access**, add scope:
   ```text
   https://www.googleapis.com/auth/calendar.app.created
   ```
4. Under **Clients**, create an **OAuth 2.0 Web Client** and add this exact **Authorized redirect URI**:
   ```text
   https://<your-domain-or-worker-url>/api/auth/callback
   ```
5. Upload your secrets to Cloudflare Workers:
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   openssl rand -base64 32 | npx wrangler secret put ENCRYPTION_KEY
   ```
6. If your Google OAuth app is in **Testing** mode, add your Gmail under **Audience → Test users** (or click **Publish app** for open multi-user access).

### 5. Build & deploy

```bash
pnpm typecheck
pnpm test
pnpm run deploy
```

*(Note: `pnpm run deploy` runs `expo export --platform web` into `apps/app/dist` and deploys both the API Worker and static web app via `wrangler deploy`.)*

---

## Local Development & Building Apps

```bash
# Run unit tests (shared billing math, cashflow forecast, crypto, Calendar RRULE helpers)
pnpm test

# Typecheck all packages
pnpm typecheck

# Run local D1 migrations & Worker API
pnpm db:migrate:local
pnpm dev:worker

# Start Expo dev server (Web / iOS / Android)
pnpm dev:app

# Run or build standalone desktop app (macOS / Windows — requires Rust)
pnpm desktop:dev
pnpm desktop:build

# Preview or re-render the Remotion launch video
cd promo-video && npm run dev
cd promo-video && npm run render
```

---

## Security Notes

- Session tokens are SHA-256 hashed before storage in D1 (`HttpOnly; Secure; SameSite=Lax` `__Host-` cookies on web; short-lived one-time code exchange to Bearer tokens on native/desktop).
- Google Calendar refresh tokens and notification channel secrets (Telegram bot token, Discord/Webhook URLs, custom Resend API keys) are encrypted with **AES-GCM** using `ENCRYPTION_KEY`.
- Never commit `.dev.vars`, `.env`, or signing keystores.

---

## License

MIT
