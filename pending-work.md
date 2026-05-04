# Pending work — support dashboard & related

Continuation tracker for the prioritised improvement list discussed across
sessions. Closed on 2026-04-29: items 1, 2, 3, 4, 5 done; 6 (search) and
7 (chat unread indicator) deferred indefinitely; 8 and 9 already done in
earlier sessions; **Social Trading providers v2 (ST1–ST5) shipped 2026-04-29**;
**Notifications system rewrite (NS1–NS7) shipped 2026-04-29**;
**ticket search by email/phone shipped 2026-05-01** (partial revival of item 6).

## Active — Account Manager (planned 2026-04-29, not started)

A dedicated customer profile page for support — replaces the current
"open the drawer and edit one thing inline" flow. The drawer stays as
a quick read-only summary; a new «مدیریت پروفایل ←» button on it routes
to `/dashboard/customer/[id]`, where every section is editable.

**Architecture confirmed with the user (2026-04-29):**
- Drawer stays. It's a peek; it does not grow more editors.
- New profile page is the workbench. Tabs/sections, multi-column layout,
  bookmarkable per customer.
- Tickets / chat tabs in the dashboard stay as-is. AM5/AM6 *augment*
  with inline actions on the profile page; they do not replace the
  dashboard tabs.

**Cross-cutting rules for every AM step:**
- Every mutation calls `audit({ ... })` with `details: { before, after }`.
- Every client-affecting change calls `notify({ userIds: [customer.id], ... })`
  using the system from NS1.
- Permissions: AM3 is **admin-only**; AM4–AM8 are support+admin.

| # | Item | Status |
| -- | ---- | ------ |
| AM0 | Foundation. New route `frontend/src/app/dashboard/customer/[id]/page.tsx` with a sectioned layout (profile / KYC / wallet / social trading / tickets / chat / audit history). Read-only at first, pulling from existing endpoints. Trim `CustomerDrawer.tsx` to a quick summary card and add a `«مدیریت پروفایل ←»` button that routes to the new page. Ships nothing user-visible alone — pure scaffolding. | DONE 2026-04-29 |
| AM1 | Per-provider social trading. On the profile page, loop over `socialAccounts` (one editor per row, titled by `providerRef.name`) instead of `accounts[0]`. Send `providerId` not legacy `provider: 'hayati'`. Add inline «تایید» (→ active) / «رد» (→ suspended) buttons for `inactive` rows. Drops the `enrollMine` empty-body fallback and the legacy `provider` ENUM column on `SocialTradingAccount` (the "Future plan" cleanup item). | DONE 2026-04-29 |
| AM2 | Wallet management. Edit `address`, `network`, `platformBalance`, `notes`. Backend: support-only `PATCH /api/wallet/user/:userId`. Audit + notify the customer on balance changes. | DONE 2026-04-29 |
| AM4 | Profile fields. firstName, lastName, nationalId, gender, birthDate, country, address, rocoAccountNumber. Backend: support-only `PATCH /api/users/:userId/profile`. Uniqueness checks for `nationalId`. Audit + notify. | DONE 2026-04-29 |
| AM5 | Ticket actions inline. Accept / transfer / status-change / quick-reply on the customer's tickets, from the profile page (in addition to the dashboard tickets tab — does not replace it). Mostly UI on top of existing endpoints. | DONE 2026-04-29 |
| AM6 | Chat actions inline. Send box + accept-if-unassigned, on top of the chat history block on the profile page. | DONE 2026-04-29 |
| AM8 | KYC re-trigger. Button + reason modal that flips the customer's `kycStatus` to `rejected`, marks the latest `Kyc` row `rejected` with that reason, audits, and notifies the client (so they get the same "اصلاح و ارسال مجدد" prompt as a normal review-reject). Uses the existing review path. | DONE 2026-04-29 |
| AM3 | Credentials (email + phone). Backend: admin-only `PATCH /api/users/:userId/credentials`. Re-validate uniqueness, audit old→new, force-disconnect the target's sockets via a new `auth:invalidate` event in their `user:<id>` room (client-side listener clears the token and redirects to login), notify them. Confirmation modal in UI. Last among the edits because it's the riskiest. | DONE 2026-04-29 |
| AM7 | Audit history panel inside the profile page. Timeline of `audit_logs` filtered by this customer's user ID. Cheap to build once AM2/AM4/AM3/AM8 are auditing properly. | DONE 2026-04-29 |

**Recommended build order:** AM0 → AM1 → AM2 → AM4 → AM5 → AM6 → AM8 → AM3 → AM7.
Foundation first, then the bug-shaped fix (AM1), then the low-risk wins
(AM2/AM4), then the inline UX additions (AM5/AM6), then the workflow
action (AM8), then the riskiest edit (AM3) once the audit/notify pattern
is settled, then the read-only audit timeline (AM7).

**Notes for later, deferred from this bundle:**
- Force-logout-without-credential-change, account suspension, soft-delete,
  payment history. None requested for v1.
- Item 10 in "Lower priority" below ("Admin user management UI") overlaps
  partially with AM3/AM4 — but item 10 is about **staff** accounts, this
  bundle is about **client** accounts. They stay separate.

## Active — Client Profile (planned 2026-04-30, not started)

A client-facing profile area at `/account`, mirroring the support-side
AM workbench but scoped to the logged-in user. Multi-tab layout (not a
single long page) so each concern stands alone and is bookmarkable.

**Architecture:**
- New route group `frontend/src/app/account/` with a shared layout that
  renders left-side tab nav + active tab content.
- Sub-routes per tab so URLs are stable: `/account/settings`,
  `/account/profile`, `/account/social-trading`, `/account/wallet`,
  `/account/kyc`, `/account/activity`.
- Self-serve `/me` endpoints sit alongside the existing support-only
  `:userId` ones — they share controllers but enforce stricter rules
  (current-password required, OTP-gate sensitive changes, KYC-lock
  fields that were verified).
- Reuse AM components where possible (per-provider row from AM1, wallet
  card from AM2, audit timeline from AM7) with permission-scoped props.

**Cross-cutting rules:**
- Every self-mutation calls `audit({ ... })` with `actorId = self`.
- Email / phone / password changes call `notify({ userIds: [self], ... })`
  as a security-event confirmation.
- Fields verified during KYC (nationalId, birthDate, firstName, lastName)
  are read-only once `kycStatus = approved`. Editable while pending or
  rejected.

| # | Item | Status |
| -- | ---- | ------ |
| CL0 | Foundation. `frontend/src/app/account/layout.tsx` with tab nav, plus empty `page.tsx` per tab. Auth guard (redirects to `/client-login` if not logged in). Header «حساب کاربری» link. Ships nothing user-visible per-tab — pure scaffolding. | DONE 2026-04-30 |
| CL1 | **حساب کاربری (settings)** tab. Change email (notify-old-address gate), change phone (SMS OTP to new number), change password (current-password required). Backend: `PATCH /api/users/me/credentials` + `POST /me/credentials/mobile-otp`. Token reissued on save. Email-OTP deferred — see "Notes" below. | DONE 2026-04-30 |
| CL2 | **اطلاعات شخصی (profile)** tab. firstName, lastName, gender, country, address, birthDate, nationalId. Backend: `PATCH /api/users/me/profile` — sibling of AM4. KYC-verified fields are read-only once `kycStatus = approved`. | DONE 2026-04-30 |
| CL3 | **معاملات اجتماعی (social trading)** tab. Per-provider list with status badges (active / pending / suspended), enroll into available providers, view personal stats per subscription (return, fees, age). Reuses AM1's per-provider row component. Read-mostly; the only client-side mutation is "request enrollment". | DONE 2026-04-30 |
| CL4 | **کیف پول (wallet)** tab. Balance read-only. Edit `address` and `network` (self-serve). Backend: `PATCH /api/wallet/me` — narrower than AM2's support endpoint (no `platformBalance`, no `notes`). Audit + notify on address change (security-relevant). | DONE 2026-04-30 |
| CL5 | **احراز هویت (KYC)** tab. Show current status. If rejected, surface the reason and a resubmit button that routes to `/kyc` with prefilled data. If approved, read-only summary of submitted docs. | DONE 2026-04-30 |
| ~~CL6~~ | ~~**فعالیت (activity)** tab.~~ Dropped 2026-04-30 — clients don't need a self-audit view. Audit log remains support-only via AM7. | DROPPED |
| CL3.1 | Per-enrollment stat overhaul on `/account/social-trading`: replaced Balance/P-L/Fee/Age with Balance, Profit (this/prev month), Performance Fee (this/prev month), Copied Positions, Return (from `providerRef.return`). Added the 5 new fields to `SocialTradingAccount`, extended the support PATCH endpoint and the AM1 per-enrollment editor with matching inputs. `pnl` column kept in DB but dropped from all UI. | DONE 2026-04-30 |
| WM1 | Wallet method tabs on `/wallet/deposit` and `/wallet/withdraw`. Deposit: USDT crypto / TCFlex (deposit-only, external link + "TCFlex account before internet restrictions" disclaimer) / Exchange (amount → ticket prefill). Withdraw: USDT crypto / Exchange (amount → ticket prefill). Both new methods work for platform and social_trading sources. TCFlex URL is a placeholder (`https://tcflex.example.com`) until real link supplied. | DONE 2026-04-30 |

**Recommended build order:** CL0 → CL2 → CL4 → CL5 → CL3 → CL1.
(CL6 was dropped before implementation of CL1 — clients don't need a
self-audit view.)
Foundation first, then the low-risk read/edit tabs (profile, wallet,
KYC), then social trading (more moving parts), then activity (depends
on prior tabs writing audit rows worth showing), then credentials last
(highest risk: OTP flow + token reissue + force-logout-other-sessions).

**Notes deferred from this bundle:**
- **Email-OTP** for the email-change flow. Today the gate for an
  email change is current-password + a security email to the OLD
  address. Adding an OTP-to-new-address would require extending
  the `OtpCode` model (currently keyed on `mobile`) to support
  non-mobile channels. Revisit when convenient.
- Active-sessions list with per-session revoke. Not in v1.
- 2FA / TOTP enrolment. Not in v1.
- Self-serve account deletion / data export. Not in v1.
- Linking the existing `/social-trading`, `/ticket`, `/chat` pages into
  the tab shell vs. keeping them standalone — decided **keep standalone**
  for now; `/account/social-trading` is a stats/management view, not a
  replacement for the trading page.

## Pre-prod hardening — done 2026-04-30

Four hard-essential gaps closed before first prod cut:

- **Migrations**: `sync({ alter: true })` is dev-only; prod runs
  `sync({ alter: false })` + umzug migrations from `backend/migrations/`.
  Future schema changes MUST be paired with a migration file. Workflow
  in `backend/migrations/README.md`.
- **500 responses**: new `src/lib/errors.js → serverError()`; never
  echoes `e.message` in production. All 23 callsites converted.
- **Magic-byte file sniff** wired into KYC + ticket uploads (was a
  silent no-op due to wrong API call). Rejects MIME-spoofed files.
- **`/auth/verify-otp` rate limit**: 5/15min/IP, prevents OTP brute-force.

Still open before launch (NOT in this round, see suggestion list):
TCFlex real URL, Sentry/error tracking, admin user-management UI,
audit-log retention policy, ESLint config, backup drill,
JWT refresh flow, polished empty/error states.

## Out of scope for the notifications rewrite (revisit later)

- Audio cues — `ChatPanel` and the dashboard each play their own ding
  today. The new bell adds its own ding via `lib/notify.ts`. Consider
  centralising once the new bell has settled in production.
- Auto-prune old read notifications (TTL or LRU). Not needed for MVP;
  revisit when the table grows.

## Future plan (not in scope this round)

- Client dashboard "my providers" section (manage / view enrollments).
- Per-provider deposit/withdraw routing — currently a single
  `source=social_trading` ticket isn't tied to a specific provider, and
  the deposit/withdraw sections on `/social-trading` use aggregate
  "any-active" semantics as an interim.
- *(Legacy `provider` ENUM cleanup folded into AM1 above.)*

## Lower priority (carry-over)

| # | Item | Status |
| -- | ---- | ------ |
| 10 | Admin user management UI (delete support account, change email, reset password). Currently doable only via SQL or one-off Node scripts. | NOT DONE |
| 11 | Audit log filters by actor and by date range. `AuditPanel.tsx` shows the log but has no filter UI. | NOT DONE |

## Recommended order

1. Account Manager (AM0–AM8) — when ready.
2. 10 — admin user management UI (staff accounts; complementary to AM).
3. 11 — audit log filters.

## Source-of-truth references

- Spec for the social trading feature: `socialtrading.md`.
- Running changelog: `CHANGELOG.md`.
