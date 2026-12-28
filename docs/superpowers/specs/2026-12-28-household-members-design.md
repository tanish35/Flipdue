# Household members: design

Date: 2026-12-28
Status: awaiting review

## Goal

Let a user record who pays for each subscription, see cost per person, and
email members reminders for the subscriptions they pay towards.

## Scope

In scope: members, one owner or a custom percentage split per subscription,
per-person filtering and totals, opt-in member reminder emails, backup
support.

Out of scope: separate logins, settle-up tracking ("who owes whom"), member
names in the `.ics` feed or Google Calendar, non-email channels for members.

## Data model

Migration `apps/worker/migrations/0004_household_members.sql`.

**`members`**: `id`, `user_id` (cascade), `name`, `color`, `email` (nullable),
`email_status` (`none` | `pending` | `confirmed` | `unsubscribed`),
`confirm_token_hash`, `confirm_expires_at`, `confirm_sent_at`,
`unsubscribe_token`, `created_at`, `updated_at`.

**`subscription_shares`**: `subscription_id` (cascade), `member_id`
(nullable), `percent`.

**`member_notification_logs`**: `id`, `member_id` (cascade),
`subscription_id` (cascade), `renewal_date`, `days_before`, `status`,
`error_text`, `sent_at`. Unique on member, subscription, renewal date and days
before. The existing `notification_logs` table requires a channel, so it can't
hold these.

**`email_suppressions`**: `email_hash`, `created_at`. Addresses that have
unsubscribed.

**You** are not a row in `members`. A share with `member_id` NULL is yours.

| Share rows | Meaning |
| --- | --- |
| none | You pay it all (every existing subscription) |
| one, 100% | One other member pays it all |
| two or more | Custom split |

No existing row needs to change.

## Rules

- Up to 10 members per user. Names are required and unique per user.
- Percentages are above 0, have at most two decimals, and total exactly 100.
- A member appears at most once per subscription, and so does "you".
- "Split equally" gives the leftover 0.01 to the first person
  (33.34 / 33.33 / 33.33).
- A member's cost is the subscription price times their percentage. Totals are
  summed before rounding.
- Deleting a member moves their share to you, merging it with yours if you
  already have one. If that leaves you at 100%, the rows are removed. This
  happens in one D1 batch.

## API

- `GET`, `POST /api/members` and `PATCH`, `DELETE /api/members/:id`, scoped to
  the signed-in user.
- `POST /api/members/:id/resend-confirmation`.
- Subscriptions gain `shares: Array<{ memberId: string | null; percent: number }>`.
  Omitting `shares` on update keeps the current split; an empty array gives it
  back to you. A member ID belonging to another user is rejected.
- Public routes `/api/members/confirm` and `/api/members/unsubscribe`, keyed
  by token.

The split arithmetic and validation live in `packages/shared/src/shares.ts`,
used by both the Worker and the app.

## Screens

- **Settings:** a Household section to add, rename and remove members, showing
  each email's status with a resend button.
- **Add/edit subscription:** a "Who pays" picker and a **Custom split** toggle,
  off by default. When on, each chosen person has a percentage field, with a
  "Split equally" button. Save is disabled until the total is 100%.
- **Calendar and list:** coloured initials on items that aren't wholly yours,
  and a filter by person. The filter shows the items that person pays towards,
  with their share as the amount.
- **Stats:** monthly cost per person. Overall totals and budget stay
  household-wide.

The Household section, "Who pays" picker, badges and filter stay hidden until
the first member exists, apart from the control that adds one.

## Member emails

**Confirming.** Saving an address sets it to `pending` and sends one
confirmation email with a link valid for 7 days. The token is stored hashed.
The link opens a page with a Confirm button, so mail scanners that follow
links can't confirm by accident. Changing the address starts again.

**Limits.** At most 5 confirmation emails per user per day, and three per address
per day.

**Unsubscribing.** Every member email has an unsubscribe link and a
`List-Unsubscribe` header. Unsubscribing adds the address to
`email_suppressions`, so no account can send to it again until its owner asks
to be removed from that list (handled manually).

**Sending.** The reminder cron emails confirmed members for subscriptions they
have a share in, on the same days as your own reminders (the subscription's
reminder day and the day itself), at your reminder time and timezone. The email
shows the full price and their share. This runs even if you have no channels of
your own, so the current early exit in `runScheduledReminders` has to change.

Member emails always use the server's Resend key. If the server has none, the
email field says email isn't set up.

## Errors

A failed member email is logged and doesn't stop other reminders. A failed
confirmation email leaves the member `pending` and shows the error in Settings.

## Backup

JSON export gains a `members` list (name, color, email) and `shares` on each
subscription, keyed by member name. Import matches members by name, creates
missing ones, and marks imported emails `pending` without sending anything.
Old backups without these fields still import. CSV gains a `whoPays` column
(for example `You:50|Asha:50`), export only.

## Testing

- Shares: totals, rounding, equal split, duplicates, invalid member IDs.
- Member deletion, with and without an existing share of yours.
- Emails: nothing sent while pending, unsubscribed or suppressed; no duplicate
  sends; one failure doesn't block the rest; rate limits; expired tokens.
- Import and export round trip, including an old backup.

## Also needed

- Update `apps/app/public/privacy.html`: Flipdue will store other people's
  names and email addresses.
- Member emails count against the Resend sending limit of the server's plan.
  Check the daily limit before launch.

## Build order

1. Members and splits: migration, shared logic, API, Settings and the
   subscription form.
2. Badges, filter, stats and backup.
3. Member emails and the privacy update.

Each step can ship on its own. The email field stays hidden until step 3.
