# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] - 2026-05-06

### Support dashboard — «سوشال تریدینگ» tab

New top-level tab in the support dashboard listing every social-trading
enrollment across all clients, so support can manage requests from one
place instead of opening each customer's profile. Default view is
`status=inactive` (pending requests). Filter chips: «در انتظار / فعال /
تعلیق / همه».

Each row shows customer (avatar + name + email/mobile, click → opens
drawer), provider name, balance, status chip with creation timestamp,
and quick actions:

- **تایید** (inactive → active) — uses the existing
  `PATCH /api/social-trading/user/:userId` path, so audit + client
  notification already fire from `socialTradingController`.
- **رد** (inactive → suspended) / **تعلیق** (active → suspended).
- **فعال‌سازی مجدد** (suspended → active).
- **پروفایل ←** link to `/dashboard/customer/[id]` for full management.

Also reacts to the global `panel:refresh` event (and `dashboard:update`
socket fan-out) so other agents' actions reflect live.

- Backend: new `GET /api/social-trading` (support+admin) →
  `socialTradingController.listAll` with optional `?status=` filter,
  newest-first. Reuses the existing `attachId` shape.
  (`backend/src/controllers/socialTradingController.js`,
  `backend/src/routes/socialTrading.js`)
- Frontend: `SocialTradingPanel` component, wired into
  `frontend/src/app/dashboard/page.tsx` as a new `social_trading` tab,
  added to the `Tab` union and the `switch-tab` event whitelist.
  (`frontend/src/components/dashboard/SocialTradingPanel.tsx`,
  `frontend/src/components/dashboard/types.ts`)

### Connection guide page (proxy setup for MT5 + Windows)

Added a public-facing guide page at `/connection-guide` covering proxy
setup so clients can keep accessing MT5 and the Roco client portal during
international-internet restrictions. Two tabs:

- **راهنمای اتصال به پروکسی در متاتریدر ۵** — step-by-step Tools → Options
  → Server flow with `mt5.vipalpha.space:443` (HTTP).
- **راهنمای فعال‌سازی پروکسی اختصاصی** — Windows Settings → Network &
  Internet → Proxy walkthrough using `http://mt5.vipalpha.space` port 443,
  with notes about disabling auto-detect and turning the proxy off when
  browsing other sites.

Discovery hooks:

- Prominent banner card at the top of the landing page, shown to both
  signed-out and signed-in users (`frontend/src/app/page.tsx`,
  new `ConnectionGuideBanner`).
- «راهنمای اتصال» button added to the global header on md+ screens
  (`frontend/src/components/Header.tsx`).

New file: `frontend/src/app/connection-guide/page.tsx`.

### Support — open a new ticket on behalf of a client

Support/admin can now initiate a ticket *to* a client from the customer
profile page (Account Manager). Previously support could only reply to
existing tickets.

- `POST /api/tickets` accepts an optional `clientId` when the caller is
  support/admin. The ticket is created on behalf of that user, the
  acting agent is set as `assignedToId`, status is set directly to
  `in_progress`, the client is notified (link → `/ticket`), and a
  `ticket.created_for_client` audit row is written. Client-initiated
  posts behave exactly as before.
  (`backend/src/controllers/ticketController.js`)
- New `NewTicketForCustomer` component in `/dashboard/customer/[id]`
  «تیکت‌ها» section: subject, category, body, optional attachment.
  Prepends the new ticket into the on-page list on success.
  (`frontend/src/app/dashboard/customer/[id]/page.tsx`)

## [Unreleased] - 2026-05-01

### Support dashboard — ticket search by client email / phone

Revives the deferred "item 6" search task, scoped to tickets only. Support
can now find tickets by typing part of the client's email or mobile.

- `GET /api/tickets` accepts a `q` query param. When set, the existing
  `client` include becomes `required: true` and adds an `Op.or` of
  `iLike` matches on `client.email` and `client.mobile`. Combines with
  the existing `assigned`, `category`, and pagination filters.
  (`backend/src/controllers/ticketController.js`)
- `TicketsPanel` gains a debounced (300ms) search input above the
  category chips. Resets to page 1 on each new query and threads the
  value through `load()`. (`frontend/src/components/dashboard/TicketsPanel.tsx`)

## [Unreleased] - 2026-04-30

### Backend — pre-prod hardening (migrations, error leaks, file sniff, OTP rate limit)

Four hard-essential gaps the app was carrying into production:

- **Migrations replace `sync({ alter: true })` in prod.** Boot now branches
  on `NODE_ENV`: dev keeps `sync({ alter: true })` for fast iteration;
  prod runs `sync({ alter: false })` (creates missing tables, never
  alters existing ones) followed by umzug-managed migrations from
  `backend/migrations/`. New `src/migrate.js` exposes `runMigrations()`
  for boot-time use and a CLI (`node src/migrate.js up|down|status`).
  Three new npm scripts: `migrate`, `migrate:status`, `migrate:down`.
  State tracked in `sequelize_meta`. `migrations/README.md` documents
  the workflow. From now on, every model change must be paired with a
  migration file.
- **500 responses no longer leak `e.message` in production.** New
  `src/lib/errors.js` exports `serverError(res, e, fallback)`; in prod
  it returns a generic Persian "internal error" message, in dev it
  echoes `e.message` for debugging. All 23 inline
  `res.status(500).json({ error: e.message })` callsites across nine
  controllers (`auth`, `client`, `passwordReset`, `kyc`,
  `socialTrading`, `provider`, `user`, `stats`, `wallet`) replaced
  with `serverError(res, e)`. Health-check 503 left as-is — its body
  is operational signal.
- **Magic-byte sniff actually works now.** `middleware/fileValidator.js`
  was using a v17/ESM API call (`fileTypeFromBuffer`) on the v16/CJS
  package, then swallowing the resulting `TypeError` in a bare
  try/catch — i.e. silently a no-op. Rewrote to use the v16 API
  (`FileType.fromBuffer`), reject any file whose detected MIME isn't
  in an explicit allow-list (png/jpeg/webp/pdf), and clean up the
  uploaded file on rejection. doc/docx are skipped (their magic bytes
  overlap with generic ZIP/OLE; we trust multer's MIME there). Wired
  into both KYC upload routes (`submit`, `resubmit`) and the ticket
  upload routes (`create`, `reply`).
- **`/auth/verify-otp` was unrate-limited.** Anyone could brute-force
  OTP codes once the corresponding `send-login-otp` had been issued.
  Added `loginLimiter` (5 attempts / 15 min / IP) — same cap used by
  the other auth endpoints.

### Auth — "remember me" + profile lands on social trading

- `/account` now redirects to `/account/social-trading` instead of
  `/account/settings`. Returning users see their providers/positions
  first; settings is still one tap away in the tab bar.
  File: `frontend/src/app/account/page.tsx`.
- **«مرا به خاطر بسپار»** checkbox added to `/login` (support) and to
  the email-login form on `/client-login`. The phone-OTP form does not
  expose the option — OTP login defaults to persistent storage as
  before. Defaults to checked,
  preserving today's behavior. When unchecked the JWT is stored in
  `sessionStorage` instead of `localStorage` — it's cleared the moment
  the browser tab closes. `setToken(t, remember)` now picks the right
  store and clears the other; `getToken` reads either; `clearToken`
  wipes both. Existing in-app callers (credential self-update etc.)
  default to `remember=true` so behavior is unchanged for them.
  Files: `frontend/src/lib/api.ts`, `frontend/src/app/login/page.tsx`,
  `frontend/src/app/client-login/page.tsx`.

### Social Trading — fill the empty space

After the deposit/withdraw/wallet sections were pulled, the page felt
hollow. Added two new blocks:

- **«اشتراک‌های من» strip** at the top, only when the user has any
  enrollments. Compact 3-column grid with provider name, status chip,
  Balance, Profit (this month), and Copied Positions. A «مدیریت کامل ←»
  link routes to `/account/social-trading` for the full editor.
- **"How it works" 3-step block** + **FAQ** (4 collapsible items) +
  **risk-disclosure alert** at the bottom. Static content — covers
  enrolment / deposit / fee mechanics, balance update cadence,
  multi-provider, withdrawal path, and the no-guaranteed-returns
  disclaimer.

The Enrollment type now reads `balance`, `profitThisMonth`,
`copiedPositions`, and `providerRef.name` from `/api/social-trading/me`
(fields already populated by the CL3.1 backend changes).
File: `frontend/src/app/social-trading/page.tsx`.

### Social Trading — slim down to provider catalogue only

The standalone `/social-trading` page no longer hosts deposit, withdraw,
or wallet-management UI — those concerns now live exclusively on
`/wallet/deposit` and `/wallet/withdraw` (where the new method tabs and
`source` toggle already cover the social-trading source). The page now
shows the provider catalogue + a footer line linking to the wallet
pages. Removes the `useWalletData` dependency and the
`DepositSection` / `WithdrawSection` / `AddWalletSection` imports.
File: `frontend/src/app/social-trading/page.tsx`.

`AddWalletSection` is now shown unconditionally under the crypto tab on
both `/wallet/deposit` and `/wallet/withdraw` (previously only rendered
when no wallet existed). The component already handles both states —
create form when missing, read-only summary + "send ticket to change"
when present — so users can manage their wallet directly from the same
flow they use to deposit/withdraw.

### Client Profile — "increase balance" shortcut on wallet tab

Added an «افزایش موجودی ←» button next to the platform balance figure on
`/account/wallet`. Routes to `/wallet/deposit` so users can top up
without first navigating away from the profile area.
File: `frontend/src/app/account/wallet/page.tsx`.

### Wallet — TCFlex + Exchange deposit/withdraw methods

`/wallet/deposit` and `/wallet/withdraw` now have a method-tab selector
above the existing source toggle. Existing USDT-crypto flow is unchanged
— it's just one method among several now.

- **Deposit methods**: USDT (کریپتو) — existing; **TCFlex** —
  external-link button to a placeholder URL with a clear disclaimer that
  the method only works for users who already had a TCFlex account
  *before* the internet restrictions; **Exchange** — amount input that
  routes the user to `/ticket?category=deposit&...` with subject and
  body prefilled, so support can take over from there.
- **Withdraw methods**: USDT (کریپتو) — existing; **Exchange** — same
  amount → prefilled ticket flow as deposit, but routes to
  `/ticket?category=withdraw&...`. TCFlex is intentionally absent here —
  user spec said TCFlex is deposit-only.
- Both new methods work for both `platform` and `social_trading`
  sources via the existing source toggle. Files:
  `frontend/src/components/WalletSections.tsx` (new
  `TCFlexDepositSection` + `ExchangeSection`),
  `frontend/src/app/wallet/deposit/page.tsx`,
  `frontend/src/app/wallet/withdraw/page.tsx`.
- The TCFlex URL is a placeholder (`https://tcflex.example.com`) until
  the real one is supplied — single constant `TCFLEX_URL` at the top of
  `WalletSections.tsx`.

### Client Profile — social trading per-enrollment stats

The client's «اشتراک‌های من» cards on `/account/social-trading` now show
the stats the user actually cares about: balance, profit (this month vs.
previous month), performance fee (this month vs. previous month), copied
positions, and the provider's return %. The old `pnl` and `age (days)`
rows are gone — `pnl` is fully replaced by the two profit fields.

- **Model** (`backend/src/models/index.js`): added
  `profitThisMonth`, `profitPrevMonth`, `feeThisMonth`, `feePrevMonth`
  (DECIMAL 20,8) and `copiedPositions` (INTEGER) to
  `SocialTradingAccount`. The legacy `pnl` column stays in the DB so we
  don't lose data already entered, but it is no longer surfaced in the
  UI.
- **API** (`socialTradingController.js:updateByUserId`): the support
  PATCH endpoint accepts the five new fields. Audit `before/after`
  snapshots include them so AM7's audit timeline stays meaningful.
- **Client UI** (`frontend/src/app/account/social-trading/page.tsx`):
  replaced the Balance / P/L / Performance Fee / Age stats with the
  new five. Return is read from `providerRef.return` (provider-level,
  per spec).
- **Support UI** (`frontend/src/app/dashboard/customer/[id]/page.tsx`,
  `SocialEditor`): per-enrollment editor lost its `pnl` field and
  gained five new inputs (the four monthly figures in a 2-col grid +
  copied-positions). Read view shows them too. Notes still survive.

### Client Profile — pre-prod hardening pass

Closes the security and UX gaps flagged after CL1 shipped. Email-OTP
remains the one acknowledged deferral.

Security:
- **Wallet address change now requires the current password.**
  `PATCH /api/wallet/me` (`walletController.js:updateMine`) bcrypt-
  compares before persisting any address change. Network-only
  changes still pass without it. The address is the highest-value
  field on the platform, so we treat it like a credential.
- **Credential self-update force-logs-out other sessions.**
  `updateMyCredentials` now emits `auth:invalidate` to the user's
  socket room (matching the AM3 admin pattern). The session that
  initiated the change suppresses the broadcast for itself by
  setting `auth_self_change` on `sessionStorage` immediately
  before the request — `handleAuthInvalidate` in `lib/api.ts`
  consumes that flag exactly once.
- **Rate limit on `/me/credentials/mobile-otp`** — 3 requests per
  hour per IP. Each call costs an SMS to a number the requester
  picked, so the cap is tight.
- **birthDate validation** in `updateMyProfile` rejects future
  dates and ages > 120 — matches the KYC submit-time validation.

UX:
- Confirmation prompts on email change, mobile change, and
  wallet address change. `window.confirm` for v1; a styled modal
  is a future polish.
- Header «حساب کاربری» link is now visible on mobile (dropped
  the `hidden sm:inline-flex` classes).
- `Loading` spinner replaces plain "در حال بارگذاری…" text on
  every `/account/*` tab.
- Wallet tab inlines a "register your wallet" form when the user
  has none, instead of bouncing to `/social-trading`.
- Confirmation prompt before social-trading enrollment.

### Client Profile CL1 — self-serve credentials editor

Closes the CL bundle. Clients can now change their own email,
mobile, and password from the «حساب کاربری» tab. Each path has a
gate proportional to its risk:

- All three actions require the **current password** as the
  base gate.
- **Mobile change** also requires an **SMS OTP** to the new
  number, reusing the existing `OtpCode` table and Hamkaran
  sender. Two-step flow: POST `/me/credentials/mobile-otp` (sends
  the code) → PATCH `/me/credentials` (commits with the code).
- **Email change** sends a security email to the **old** address
  announcing the change — primary anti-takeover signal in the
  absence of email-OTP infra. Email-OTP-to-new-address is
  intentionally deferred (would require an OtpCode schema change
  to support a non-mobile channel; tracked as a future item).

Backend:
- **`backend/src/controllers/userController.js`** — added
  `requestMobileChangeOtp` and `updateMyCredentials`. The latter
  handles all three credential paths in one call (the client
  sends only the field(s) it wants to change), audits as
  `user.credentials.self_update` with `before`/`after` and
  `userId` in `details`, fires a security notification to the
  user, and returns a freshly-signed JWT in the response. Token
  reissue is defensive — the current payload is just `sub`+`role`
  so it's not strictly necessary, but it keeps the door closed if
  the payload ever grows to include email/mobile.
- **`backend/src/routes/users.js`** — `POST /api/users/me/credentials/mobile-otp`
  and `PATCH /api/users/me/credentials`.

Frontend:
- **`frontend/src/app/account/settings/page.tsx`** — three
  independent edit blocks (email / mobile / password) so each
  flow stands alone. Mobile uses a two-stage form (request →
  verify). On success, the new token is written via `setToken`
  so the session stays valid.

### Client Profile CL6 — dropped

Decided not to expose an audit timeline on the client side after
all — clients don't need it, and removing it shrinks the surface
area we have to think about for the security/credentials work in
CL1.

- Removed `frontend/src/app/account/activity/`.
- Removed the «فعالیت» tab from `frontend/src/app/account/layout.tsx`.
- Removed `auditMine` from `backend/src/controllers/userController.js`
  and the `GET /api/users/me/audit` route.
- **Kept** `frontend/src/components/AuditTimeline.tsx` and the
  Persian labels for `user.profile.self_update` /
  `wallet.self_update` — the support-side customer page still
  uses the extracted component, and self-update rows still show
  up there with proper labels even though the client can no
  longer see their own activity.

### Client Profile CL3 — social trading subscriptions tab

The «معاملات اجتماعی» tab is now functional. Personal-stats view
of the client's own enrollments, plus a "available providers"
catalogue for opening new ones. Reuses existing endpoints
(`/api/providers`, `/api/social-trading/me`, `/me/enroll`) — no
backend changes.

- **`frontend/src/app/account/social-trading/page.tsx`** —
  replaced the stub.
  - KYC-gated; non-approved users see a CTA to the KYC tab.
  - "اشتراک‌های من" card lists enrollments with status chip,
    `balance`, `pnl`, the provider's `performanceFee`, and age in
    days derived from `createdAt`.
  - "ارائه‌دهندگان قابل انتخاب" filters out already-enrolled
    providers and shows return / performanceFee / ageDays. The
    «افتتاح حساب» button posts to `/me/enroll` and reloads.
  - Footer link to `/social-trading` for deposit/withdraw, since
    that page remains the source of truth for funding flows.

### Client Profile CL5 — KYC status tab

The «احراز هویت» tab is now functional. Read-only view of the
client's own KYC status, with the right CTA per state. Reuses
the existing `/api/kyc/mine` endpoint and the existing `/kyc`
resubmit flow — no new backend.

- **`frontend/src/app/account/kyc/page.tsx`** — replaced the
  stub. State-driven layout:
  - `not_submitted` → CTA to start KYC.
  - `pending` → calm "in review" copy.
  - `rejected` → rejection reason in an alert + «اصلاح و ارسال
    مجدد» button to `/kyc`.
  - `approved` → reviewed-at date + a "contact support to change"
    note.
  - For any submitted state, a second card surfaces the data
    captured (name, nationalId, birthDate, country, email,
    address) plus thumbnails for the three uploaded docs that
    open the full image in a new tab.

### Client Profile CL4 — self-serve wallet editor

The «کیف پول» tab is now functional. Clients can edit their own
withdrawal `network` + `address`. `platformBalance` and `notes`
remain support-only (via the existing AM2 endpoint), since those
are pasted in from off-platform reconciliation.

- **`backend/src/controllers/walletController.js`** — new
  `updateMine`. KYC-approved gate, validates network against the
  enum and address length ≥ 8, refuses if no wallet exists yet
  (the user must POST first via the existing `createMine`).
  Audits as `wallet.self_update` with `userId` in `details`. On
  any address change, fires a `security` notification to the
  user — so a compromised account can't quietly redirect their
  withdrawals without leaving a trail.
- **`backend/src/routes/wallet.js`** — new `PATCH /api/wallet/me`.
- **`frontend/src/app/account/wallet/page.tsx`** — replaced the
  stub. Two cards: read-only platform balance, and an
  edit-in-place address card with a security-warning footer.
  Falls back to a "create one in /social-trading" prompt when no
  wallet exists yet.

### Client Profile CL2 — self-serve profile editor

The «اطلاعات شخصی» tab is now functional. Clients can edit their
own profile fields. Anything that was verified during KYC
(firstName, lastName, nationalId, birthDate) is locked once
`kycStatus = 'approved'` — only support can change those, via the
existing AM4 endpoint.

- **`backend/src/controllers/userController.js`** — new
  `updateMyProfile`. Same field whitelist and validation as the
  support-side `updateProfile`, but operates on `req.user.id` and
  rejects KYC-locked fields with 403 once approved. Audits with
  `action: 'user.profile.self_update'` and includes `userId` in
  `details` so the AM7 timeline picks it up. No notify (the actor
  is the user themselves).
- **`backend/src/routes/users.js`** — new `PATCH /api/users/me/profile`,
  declared before the `/:id/profile` route to avoid `:id` matching
  the literal `'me'`.
- **`frontend/src/app/account/profile/page.tsx`** — replaced the
  stub with a full form. Locked fields show a "(قفل‌شده)" suffix
  and `disabled` styling when KYC is approved. Only changed fields
  are sent in the PATCH body.

### Client Profile CL0 — `/account` scaffolding

Foundation for a client-facing account area that mirrors the
support-side AM workbench but is scoped to the logged-in user.
Pure scaffolding — no per-tab functionality yet; CL1–CL6 will fill
the tabs in.

- **`frontend/src/app/account/layout.tsx`** — auth guard (redirects
  non-clients out, unauthenticated to `/client-login`), shared
  header, and a horizontal tab nav reusing the existing `.tab` style.
  Tabs: حساب کاربری / اطلاعات شخصی / معاملات اجتماعی / کیف پول /
  احراز هویت / فعالیت.
- **`frontend/src/app/account/page.tsx`** — redirects to
  `/account/settings` so `/account` always lands somewhere concrete.
- **`frontend/src/app/account/{settings,profile,social-trading,wallet,kyc,activity}/page.tsx`**
  — placeholder cards per tab.
- **`frontend/src/components/Header.tsx`** — added a «حساب کاربری»
  button next to `WalletWidget`, visible only when `userRole === 'client'`.

## [Unreleased] - 2026-04-29

### Account Manager AM7 — audit timeline on profile page

Closes the AM bundle: surface every audit row that involves this
customer, in one place. Reads cleanly because AM1–AM4/AM8 already
seeded `details.userId` and `before/after` snapshots into the audit
log on every mutation.

- **`backend/src/controllers/userController.js`** — new
  `auditHistory` action. Filters with `entity = 'user' AND
  entityId = :id` ∪ `details.userId = :id` (Postgres JSONB
  containment via Sequelize), DESC by `createdAt`, paginated, with
  the actor joined.
- **`backend/src/routes/users.js`** — new
  `GET /api/users/:id/audit`, support+admin.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** —
  replaced the AM7 placeholder with `AuditTimeline`. Each row
  shows a Persianized action label, the actor's name + role, and
  a relative timestamp; click expands a pretty-printed
  `details` JSON dump.

### Account Manager AM3 — admin credentials editor + force-logout

Lets an admin change a customer's email and/or mobile from the
profile page. Forces the target's active sessions to log out via a
new `auth:invalidate` socket event, since JWT only carries `sub`
and stale tokens would otherwise keep working.

- **`backend/src/controllers/userController.js`** — new
  `updateCredentials` action. Validates email format and the
  `09xxxxxxxxx` mobile pattern, runs uniqueness checks against other
  users (409 on conflict), audits `{ before, after }` of `{ email,
  mobile }`, fires a `notify` of type `security` to the user, and
  emits `auth:invalidate` to that user's `user:<id>` room (which
  every authenticated socket auto-joins on connect).
- **`backend/src/routes/users.js`** — new
  `PATCH /api/users/:id/credentials`, **admin-only**.
- **`frontend/src/lib/api.ts`** — new `handleAuthInvalidate` helper
  that clears the local token, sets a `credentials_changed`
  sessionStorage flag, and bounces the browser to `/client-login`.
- **Frontend socket call sites** — `dashboard/page.tsx`,
  `NotificationBell.tsx`, `dashboard/ChatPanel.tsx`,
  `dashboard/TicketsPanel.tsx`, `app/chat/page.tsx`,
  `app/ticket/page.tsx`, and `dashboard/customer/[id]/page.tsx` now
  all subscribe to `auth:invalidate` and call the helper. Wherever a
  user holds a live socket, they get bounced immediately.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — new
  `CredentialsBlock` rendered as «اطلاعات ورود» section, only when
  `me.role === 'admin'`. Shows current email/mobile read-only by
  default; «ویرایش» exposes the form with a warning banner. Save
  goes through a confirmation modal that diffs old → new before
  POSTing.

### Account Manager AM8 — KYC re-trigger from profile page

Lets support flip a customer's KYC back to «رد‌شده» with a reason, so
the client gets the same «اصلاح و ارسال مجدد» prompt they'd get from a
fresh review-reject. Frontend-only — uses the existing
`POST /api/kyc/:id/review` path, which already handles audit, the
`User.kycStatus` flip, the dashboard socket event, and the
notification.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static «مدارک KYC» grid with a `KycBlock` component:
  - Shows the same three documents.
  - Adds a status line («وضعیت: … · «دلیل»») and a «درخواست اصلاح KYC»
    button (disabled when the latest KYC row is already `rejected` or
    when no submission exists).
  - Modal asks for a reason (required, shown to the client) and POSTs
    `decision: 'rejected'` to the existing review endpoint. Updates
    local user/kyc state on success.

### Account Manager AM6 — inline chat actions on profile page

Brings the chat workflow to the customer profile page: live message
stream, accept-if-unassigned, and a send box that respects the new
acceptance gate. Mirrors the dashboard «چت‌ها» tab; does not replace
it.

- **`backend/src/controllers/chatController.js`** — new `byClient`
  action: returns the most recent room for a client (preferring
  non-closed) with both `client` and `assignedTo` joined.
- **`backend/src/routes/chat.js`** — new
  `GET /api/chat/rooms/by-client/:clientId` route, support+admin only.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static "آخرین پیام‌های چت" list with a `ChatBlock` component:
  - Connects Socket.IO and joins the customer's room (`= customerId`).
  - Renders «پذیرش» when there is no assignee.
  - Renders the send box only when the agent is assigned (admin
    bypasses); otherwise shows the same gate copy used in the
    dashboard chat panel.
  - Handles `chat:denied` events from the socket and surfaces the
    server's reason inline.
  - Auto-scrolls on new messages and dedupes by id.

### Acceptance gate — support must accept before replying

Tightens the assignment rule so a support agent cannot reply to a
ticket or send a chat message until they have accepted (or been
assigned) the conversation. Admin still bypasses. Previously the
guards only blocked support from acting on conversations *owned by
another agent* — unassigned ones were a free-for-all.

- **`backend/src/controllers/ticketController.js`** — `reply` now
  rejects support requests when `assignedToId !== req.user.id`,
  including the unassigned (`null`) case. Admin and the client are
  unaffected. Error message differentiates "no owner yet" vs
  "owned by another agent".
- **`backend/src/sockets/chat.js`** — `message` handler looks up the
  `ChatRoom` for the target `clientId`; if the sender is `support`
  and isn't the assigned agent, the message is dropped and a
  `chat:denied` event is emitted to the sender.
- **`frontend/src/components/dashboard/ChatPanel.tsx`** — `canReply`
  no longer treats an unassigned room as repliable. The empty-state
  copy now says «برای پاسخ، ابتدا چت را پذیرش کنید» when there's no
  assignee, and keeps the older «اختصاص به کارشناس دیگر» when there
  is.
- **`frontend/src/components/dashboard/TicketsPanel.tsx`** —
  same shape: `canReply` requires self-assignment or admin.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** —
  `TicketCard.canAct` requires self-assignment or admin; the
  pre-existing «پذیرش» button still renders for unassigned tickets,
  so the workflow is "accept → reply" rather than a hard block.

### Account Manager AM5 — inline ticket actions on profile page

Adds quick ticket workflow on the customer profile page (in addition
to the dashboard «تیکت‌ها» tab — does not replace it). Reuses the
existing ticket endpoints; no backend changes.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static ticket list with `TicketCard`. Each card collapses to
  subject + assignee + status chip + a «باز کردن» link to the full
  dashboard view; expanded, it exposes «پذیرش» on unassigned tickets,
  status-change buttons (`in_progress` / `escalated_tech` /
  `resolved` / `closed`), a transfer select (other agents), and a
  quick-reply textarea with the «یادداشت داخلی» toggle. Honors the
  same assignment guard as `TicketsPanel`: tickets owned by another
  agent render read-only for non-admins. Reply uses `FormData` to
  match the multer-backed `/reply` route.
- Loaded the agent list once on mount via `/api/chat/agents` so the
  transfer select doesn't refetch per ticket.

### Account Manager AM4 — profile fields editor

Edit the customer's identity fields (firstName, lastName, nationalId,
gender, birthDate, country, address, rocoAccountNumber) from the new
profile page. Support+admin only.

- **`backend/src/routes/users.js`** — new
  `PATCH /api/users/:id/profile` route, gated to `support` and `admin`.
- **`backend/src/controllers/userController.js`** — new
  `updateProfile` action. Whitelists the eight editable fields,
  validates `gender` against the ENUM, rejects empty `firstName` /
  `lastName`, and runs a `nationalId` uniqueness check across all
  other users (409 on conflict). Audit `details` carry full
  `before` / `after` snapshots over the field set; the customer is
  notified ("اطلاعات حساب شما به‌روز شد") via the NS1 notify helper
  with type `profile`.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the read-only «اطلاعات شخصی» grid with a `ProfileEditor` (toggleable
  view/edit, two-column form, inline error display).

### Account Manager AM2 — wallet management on profile page

Restores wallet editing (address, network, platform balance, notes) on
the new profile page, replacing the editor that was removed from the
drawer in AM0. Adds the AM cross-cutting audit and notify pattern.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced the
  read-only wallet section with a `WalletEditor` (toggleable
  view/edit, with a fallback «ایجاد» mode when the customer has no
  wallet yet). PATCHes `/api/wallet/user/:userId`.
- **`backend/src/controllers/walletController.js`** — `updateByUserId`
  now snapshots `before` and `after` (`network`, `address`,
  `platformBalance`, `notes`) into the audit `details` instead of
  echoing the raw request body. When `platformBalance` changes (or a
  wallet is created with a non-zero balance), the customer is notified
  via the NS1 notify helper with type `wallet`. Network validation
  moved up so it runs even on first-create.

### Account Manager AM1 — per-provider social trading editors

Replaces the single-row editor (which assumed one Hayati enrollment) with
one editor per `socialAccounts` row on the new profile page. Drops the
last residue of the legacy `provider` ENUM column on
`SocialTradingAccount`, completing the multi-provider migration started
in ST1–ST5.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced the
  read-only social trading section with a `SocialEditor` rendered per
  enrollment, titled by `providerRef.name`. Supports editing
  status / balance / pnl / notes, plus quick «تایید» (→ `active`) and
  «رد» (→ `suspended`) buttons on `inactive` rows.
- **`backend/src/controllers/socialTradingController.js`** —
  `updateByUserId` now requires `providerId`; legacy `provider: 'hayati'`
  fallback removed. Audit `details` now carries `{ before, after }`
  snapshots of `status`, `balance`, `pnl`, `notes` per the cross-cutting
  AM rule. `enrollMine` no longer falls back to "first provider" on
  empty body — `providerId` is required.
- **`backend/src/models/index.js`** — dropped the legacy `provider`
  ENUM column from the `SocialTradingAccount` model. `providerId` is
  now `allowNull: false`. `bootstrapProviders` runs an idempotent
  `ALTER TABLE ... DROP COLUMN IF EXISTS provider` and drops the
  matching enum type so the schema converges on first boot.

### Account Manager AM0 — profile page scaffold

Foundation for the per-customer profile workbench. Drawer remains as a
quick peek; deeper work moves to a dedicated, bookmarkable page.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** (new) —
  read-only sectioned profile (شخصی / KYC / کیف‌پول / سوشال تریدینگ /
  تیکت‌ها / چت / تاریخچه عملیات). Pulls from existing endpoints
  (`/api/users/:id`, `/api/kyc/user/:userId`, `/api/wallet/user/:userId`,
  `/api/social-trading/user/:userId`, `/api/tickets`, `/api/chat/:room`).
  Auth-gated to `support`/`admin` like the dashboard. The «تاریخچه
  عملیات» section is a placeholder until AM7.
- **`frontend/src/components/CustomerDrawer.tsx`** — trimmed to a
  read-only summary. Removed the inline `WalletEditor` and
  `SocialTradingEditor`. Added a primary «مدیریت پروفایل ←» button at
  the top that closes the drawer and routes to
  `/dashboard/customer/[id]`. Also switched the user/KYC fetch from
  scanning all KYC submissions to direct `/api/users/:id` +
  `/api/kyc/user/:userId` calls.
- Editors will return on the profile page in AM1 (per-provider social
  trading) and AM2 (wallet management) — they are intentionally absent
  here so the workbench is the only place to mutate.

### Notifications system rewrite (NS1–NS7)

Replaces the old `NotificationBell` (2-min polling + sticky
`sessionStorage` dismissals + no per-event detail) with a real
backend-backed notification system. Click marks an item *read* — the
underlying entity stays in its own queue (tickets / chats / KYC /
social-trading) until handled there. A read-history tab («تاریخچه»)
preserves items so a too-fast dismiss is recoverable. Live-verified
end-to-end against the dev backend: a client POST `/api/tickets` fires
`notify()` and the support user sees the row via
`GET /api/notifications`.

- **`backend/src/sockets/chat.js`** — every authenticated socket now
  auto-joins `user:<id>` on connect, giving `notify()` a personal
  fan-out target. Also wired chat triggers in the `message` handler:
  pending room → all support+admin, active room → assigned agent,
  support reply → client.
- **`backend/src/models/index.js`** — added `Notification` model
  (`userId, type, title, body, entityType, entityId, link, readAt`)
  with composite indexes on `(user_id, read_at)` and
  `(user_id, created_at)`, plus the `User.hasMany(Notification)`
  association.
- **`backend/src/lib/notify.js`** (new) — `notify({ userIds, type,
  title, body, entityType, entityId, link })` helper that bulk-inserts
  rows and emits `notification:new` to each `user:<id>` room. Exposes
  `staffUserIds()` for fan-out and `setIo()` so server.js can hand it
  the live io instance. Errors are logged but never thrown — a
  notification failure must not break the originating request.
- **`backend/src/controllers/notificationController.js`** (new) —
  `GET /api/notifications?unread=1&limit&offset` returns rows + an
  `unread` count, `POST /:id/read`, `POST /read-all`. All routes
  scoped to `req.user.id` so a user can only see/mutate their own.
- **`backend/src/routes/notifications.js`** (new) +
  **`backend/src/server.js`** — route mounted at `/api/notifications`
  and `setIo(io)` wired after `attachChat`.
- **`backend/src/controllers/ticketController.js`** — fan-out on
  ticket create (all staff), reply-as-client (assigned support, or all
  staff if unassigned), reply-as-staff (the ticket's client). Internal
  notes skip the fan-out.
- **`backend/src/controllers/kycController.js`** — fan-out on submit
  and resubmit (all staff), and on review decision the client gets a
  notification with link to `/kyc` (rejected) or `/` (approved).
- **`backend/src/controllers/socialTradingController.js`** — fan-out
  to staff on a freshly-created enrollment (uses `findOrCreate`'s
  `wasCreated` flag to skip idempotent re-enrolls). On status
  transitions to `active`/`suspended`, the enrolled client gets a
  notification linking to `/social-trading`.
- **`frontend/src/components/NotificationBell.tsx`** — rewritten.
  Loads `/api/notifications` on mount, subscribes to
  `notification:new` over socket.io (so updates are instant, not
  2-min polled). Two tabs: «جدید» (unread, with count) / «تاریخچه»
  (read). Click → `POST /:id/read` then navigate to `link`.
  «پاک کردن همه» → `POST /read-all`. Uses `playDing()` from
  `lib/notify.ts` for the audio cue.
- **`pending-work.md`** — NS1–NS7 marked done; the "Active" block
  retired.

### Social trading providers — UI density pass

User feedback after ST4/ST5: cards ate too much vertical space and
labels weren't strictly aligned with their numbers. Tightened both the
client browse and the support panel:

- **`frontend/src/app/social-trading/page.tsx` &
  `frontend/src/components/dashboard/ProvidersPanel.tsx`** — replaced
  the 5-column "label-on-top / value-below" stat grid with a single
  `<dl>` of label-left / value-right rows separated by hairlines.
  Same component shape on both sides. Outer catalogue now uses
  `grid md:grid-cols-2` so two providers fit per row on desktop. The
  support edit form spans both columns (`md:col-span-2`) so its 10
  inputs stay readable.
- Stat formatter now uses `toLocaleString('en-US', …)` so big numbers
  render with thousands separators (`1,234,567`) and percentages keep
  their two decimal places aligned.

### Social trading providers — client browse page (ST4)

Replaces the single-provider summary on `/social-trading` with a real
catalogue so clients can compare providers before enrolling.

- **`frontend/src/app/social-trading/page.tsx`** — rewritten. KYC gate,
  intro, footer disclaimers all preserved. The summary card is gone;
  in its place a "ارائه‌دهندگان" section lists every provider as a
  card showing all 10 stats (English labels, LTR mono digits) plus
  either an "افتتاح حساب" button (not enrolled) or a status chip
  ("در انتظار تایید" / "فعال" / "معلق") if the user already has an
  enrollment. Enroll posts `{ providerId }` directly — the legacy
  empty-body path on the backend is no longer exercised by this page.
  Deposit/withdraw sections kept underneath; their `disabled` /
  `socialTradingActive` flags are now driven by `accounts.some(active)`
  so a user with multiple enrollments still gets the right gating.
  Per-provider deposit/withdraw routing remains future work.

### Social trading providers — dashboard tab (ST5)

Adds a support+admin "ارائه‌دهندگان" tab so the catalogue can be
managed from the UI. Without this there's nothing to seed real
provider data with for the upcoming client-side rebuild (ST4).

- **`frontend/src/components/dashboard/types.ts`** — extended the
  `Tab` union with `'providers'`.
- **`frontend/src/components/dashboard/ProvidersPanel.tsx`** — new
  file. Renders one card per provider with the 10 stat fields in a
  responsive grid; English column labels per spec, Persian buttons.
  "+ افزودن" opens an inline new-provider form at the top; "ویرایش"
  swaps the card with an inline edit form for that provider; "حذف"
  uses `confirm()` and surfaces the backend's 409 message via `alert`.
  Listens for `panel:refresh` with detail `'provider'` or `'all'` so
  cross-agent edits over socket refresh the list.
- **`frontend/src/app/dashboard/page.tsx`** — registered the new tab
  in the tab strip (between "کاربران" and the admin-only audit log)
  and routed it to `<ProvidersPanel />`. Added `'providers'` to the
  `switch-tab` event allow-list.

### Social trading providers — enroll/update by providerId (ST3)

Switches the per-user enrollment flow from the hard-coded `hayati` ENUM
to the new `Provider` FK so a user can be enrolled in several providers
at once. The legacy `provider` ENUM column is still on the row (kept
until ST5) but is no longer the source of truth.

- **`backend/src/models/index.js`** — moved the `SocialTradingAccount`
  unique index from `(user_id, provider)` to `(user_id, provider_id)`.
  `bootstrapProviders()` now also drops the obsolete index by name
  (sequelize `sync({alter})` doesn't drop replaced indexes).
- **`backend/src/controllers/socialTradingController.js`** — rewritten:
  - `getMine` returns `{ accounts, account }` with `Provider` eagerly
    loaded as `providerRef`. The singular `account` alias is preserved
    for `WalletWidget` and `useWalletData` callers — drops in ST4.
  - `enrollMine` requires `providerId`, validates against `Provider`,
    upserts via `findOrCreate` so repeats are idempotent. Empty body
    falls back to the first provider (back-compat for the current
    `/social-trading` enroll button — removed once ST4 rewrites it).
  - `getByUserId` eagerly loads `providerRef`.
  - `updateByUserId` prefers `providerId`. For one-version back-compat
    with the existing `CustomerDrawer` (which sends `provider:'hayati'`),
    the legacy ENUM key is mapped to the seed Provider by name.
- Smoke-tested live: multi-enroll, idempotent enroll, 404 on bad id,
  legacy PATCH path, providerId PATCH path. Old unique index confirmed
  dropped from `pg_indexes`.

### Social trading providers — CRUD API (ST2)

REST surface for the new `Provider` catalogue. Reads are open to any
authenticated user (clients need them to render the browse page);
writes are gated to support/admin and audit-logged.

- **`backend/src/controllers/providerController.js`** — new file.
  `list`, `getOne`, `create`, `update`, `remove`. Picks only the
  whitelisted stat fields from request bodies. `remove` blocks with
  409 if any `SocialTradingAccount` references the provider, so we
  never silently lose user enrollments. Audit + dashboard socket emit
  on every write (`provider.create` / `.update` / `.delete`).
- **`backend/src/routes/providers.js`** — new file. `GET /` and
  `GET /:id` need only `auth`; `POST /`, `PATCH /:id`, `DELETE /:id`
  add `requireRole('support', 'admin')`.
- **`backend/src/server.js`** — mounted `/api/providers`.
- Smoke-tested all five routes against the running dev server: list
  returns the seed Hayati row; create/get/patch round-trip the full
  stat sheet; delete works on unreferenced providers; delete on the
  seed (which has 1 enrollment) returns 409 as designed.

### Social trading providers — schema (ST1)

Groundwork for multi-provider social trading. Adds a real `Provider`
catalogue so support can manage arbitrary provider profiles instead of
the single hard-coded `hayati` ENUM value.

- **`backend/src/models/index.js`** — new `Provider` model with `name`
  plus the ten public stat columns (`equity`, `return`, `maxDrawdown`,
  `totalProfit`, `investors`, `investorsEquity`, `ageDays`,
  `performanceFee`, `balance`, `avgReturn`). Percentage fields are
  `DECIMAL(10,2)`; the rest are `INTEGER` per spec.
- `SocialTradingAccount` gained a nullable `providerId` UUID FK.
  The legacy `provider` ENUM column is kept for now and will be
  dropped after the routes/UI cutover (ST3) — this keeps existing
  data alive without a hard migration in dev.
- New `bootstrapProviders()` function (exported from `models/index.js`)
  is idempotent: ensures a `Provider` named `آقای حیاتی` exists and
  backfills `providerId` on any `SocialTradingAccount` rows still
  pointing at the legacy `provider='hayati'` ENUM.
- **`backend/src/server.js`** — calls `bootstrapProviders()` once after
  `sequelize.sync` on every boot.

### Chat list pagination (support panel)

The support chat list returned every matching room in one response and
had no pager — at scale the dashboard would slow down or blow past the
JSON payload size for `closed`. Mirrors the existing tickets pagination.

- **`backend/src/controllers/chatController.js`** — `rooms` now accepts
  `page` and `limit` query params (defaults 1 / 20), uses
  `findAndCountAll`, and returns `{ rooms, total, page, limit }`.
- **`frontend/src/components/dashboard/ChatPanel.tsx`** — added `page`
  and `total` state, sends `?page=...&limit=20`, resets to page 1 when
  the filter changes, and renders the same prev/next pager used by
  `TicketsPanel`. The audit-log jump-to lookup uses `limit=500` so it
  can still find rooms outside page 1.

## [Unreleased] - 2026-04-28

### Internal notes on tickets

- **`backend/src/models/index.js`** — added `internal` BOOLEAN (default
  `false`) on `TicketReply`. Marks a reply as a support-only note that
  must not be exposed to the client.
- **`backend/src/controllers/ticketController.js`** — `reply` now reads
  `internal` from the body when the author is support/admin and persists
  it on the new reply. Internal notes do **not** bump ticket status from
  `open` → `in_progress` (they're notes, not progress). `getOne` and
  `reply` strip `internal: true` replies from the payload when the
  requester is a client. Added `?category=` filter support to `list`.

### Dashboard refactor (support panel)

The `/dashboard` page was a 588-line monolith mixing socket wiring, KYC
review, ticket triage, chat, client search, and audit logs. Split into
focused components in `frontend/src/components/dashboard/` so each panel
owns its own state, sockets, and effects.

- **`frontend/src/app/dashboard/page.tsx`** — now ~100 lines. Owns auth
  bootstrap, dashboard socket (stats + cross-panel refresh fan-out),
  tab state, customer drawer state, and audit→panel jump routing.
- **New file `frontend/src/components/dashboard/types.ts`** — `Tab`,
  `TicketFilter`, `ChatFilter` shared types.
- **New file `frontend/src/components/dashboard/labels.ts`** — Persian
  status/category dictionaries previously inline in `page.tsx`.
- **New file `frontend/src/components/dashboard/StatCard.tsx`** —
  shared stat tile.
- **New file `frontend/src/components/dashboard/ClientName.tsx`** —
  clickable client-name pill that opens the customer drawer.
- **New file `frontend/src/components/dashboard/ThreadMsg.tsx`** —
  shared message bubble for ticket and chat threads. Renders a dashed
  elevated-color border when `internal` is true and shows the
  "یادداشت داخلی" eyebrow instead of "پشتیبانی".
- **New file `frontend/src/components/dashboard/KycPanel.tsx`** — KYC
  review queue with approve/reject and audit-log jump-to.
- **New file `frontend/src/components/dashboard/TicketsPanel.tsx`** —
  ticket triage. Filter by `pending` / `mine` / `closed`, by category,
  pagination, real-time `ticket:updated` socket, accept/transfer/status
  controls, and an "internal note" checkbox that posts the new
  `internal` flag on reply.
- **New file `frontend/src/components/dashboard/ChatPanel.tsx`** — live
  chat triage with the matching socket wiring.
- **New file `frontend/src/components/dashboard/ClientsPanel.tsx`** —
  client search.
- **New file `frontend/src/components/dashboard/AuditPanel.tsx`** —
  admin-only audit log with jump-to-entity.

### Fixes

- **`frontend/src/app/social-trading/page.tsx`** — restored the bottom
  disclaimer paragraph (withdrawal-policy reminder) that had been
  accidentally overwritten with a duplicate of the intro paragraph.
  Also normalised "سود/زیان" to "سود و زیان" in both paragraphs to
  match the rest of the copy.
- **`frontend/src/components/WalletSections.tsx`** — relabeled deposit
  network long names from chain names ("Ethereum (ERC20)" etc.) to
  asset-first ("Tether (ERC20)" etc.) so users see what they're sending,
  not what chain it rides on. Centered the network label above each QR.
  Stripped a stray trailing space from the copy-button class list.

## [Unreleased] - 2026-04-27

### Fixes

- **`backend/src/models/index.js`** — fixed boot crash when syncing
  `social_trading_accounts` unique index. Sequelize is configured with
  `underscored: true` globally, so the `userId` association becomes a
  `user_id` column, but `indexes.fields` are passed through to SQL verbatim.
  Changed the unique index from `['userId', 'provider']` to
  `['user_id', 'provider']`.

### Social Trading + Platform Wallet feature

A new client-facing feature for KYC-approved users: per-user platform wallet,
optional enrollment in a Social Trading programme (provider: آقای حیاتی),
USDT deposits via QR on three networks (ERC20/TRC20/BEP20), and withdrawals
locked to the user's first registered source wallet. All money movement is
manual through the existing ticket system. See `socialtrading.md` for full
spec and running log.

#### Backend

- **`backend/src/models/index.js`** — added `Wallet` model (one row per user;
  locked `network` ENUM erc20/trc20/bep20, locked `address`, `platformBalance`,
  `notes`) and `SocialTradingAccount` model (`provider` ENUM hayati,
  `status` ENUM inactive/active/suspended, `balance`, `pnl`, `notes`,
  unique on userId+provider). Extended `Ticket.category` ENUM with `deposit`
  and `withdraw`; added `Ticket.source` STRING for platform vs social trading.
  Added `User.hasOne(Wallet)` and `User.hasMany(SocialTradingAccount)` associations.
- **New file `backend/src/controllers/walletController.js`** — `getMine`,
  `createMine` (self-service, KYC-gated, one-shot — must ticket to change),
  `depositAddresses` (returns the three env-configured platform addresses),
  `getByUserId`, `updateByUserId` (support/admin only). Audit + dashboard
  socket emit on edits.
- **New file `backend/src/controllers/socialTradingController.js`** —
  `getMine` (auto-creates inactive row for KYC-approved users), `enrollMine`,
  `getByUserId`, `updateByUserId`. Same audit + socket pattern.
- **New files `backend/src/routes/wallet.js` and `backend/src/routes/socialTrading.js`**.
- **`backend/src/server.js`** — mounted `/api/wallet` and `/api/social-trading`.
- **`backend/src/controllers/ticketController.js`** — `create` now accepts
  and persists the new `source` field for deposit/withdraw tickets.

#### Frontend

- **`frontend/package.json`** — added `qrcode.react@^3.1.0` for QR rendering.
- **New file `frontend/src/components/WalletSections.tsx`** — shared
  `DepositSection`, `WithdrawSection`, `AddWalletSection`, plus
  `useWalletData` hook used by every page that needs wallet/social state.
- **New file `frontend/src/components/WalletWidget.tsx`** — header dropdown
  showing both balances + Deposit/Withdraw buttons (open `/wallet/deposit`
  and `/wallet/withdraw` in a new browser tab). Falls back to a
  "complete KYC" CTA when `kycStatus !== 'approved'`. Visible only to
  logged-in clients.
- **`frontend/src/components/Header.tsx`** — included `WalletWidget` in
  `SiteHeader` for `userRole === 'client'`.
- **New page `frontend/src/app/social-trading/page.tsx`** — main feature
  page. KYC gate, account summary (status, balance, PnL, 24h cadence
  notice), enroll button when no row exists, embedded
  add-wallet/deposit/withdraw sections, Iranian-providers disclaimer.
- **New pages `frontend/src/app/wallet/deposit/page.tsx` and
  `frontend/src/app/wallet/withdraw/page.tsx`** — dedicated routes opened
  from the header widget; share UI via `WalletSections` components and
  pick platform vs social_trading via a chip toggle.
- **`frontend/src/components/CustomerDrawer.tsx`** — fetches and renders
  `Wallet` and `SocialTradingAccount` data; new inline `WalletEditor`
  (network, address, platformBalance, notes) and `SocialTradingEditor`
  (status, balance, pnl, notes) for support edits via PATCH endpoints.
- **`frontend/src/app/ticket/page.tsx`** — reads `?category`, `?source`,
  `?subject`, `?body` query params on mount to pre-fill the new-ticket
  form. Categories `deposit` and `withdraw` added to the dropdown.
  Form now submits the `source` field.

#### Spec / docs

- **New file `socialtrading.md`** at project root — full spec plus a
  running, chronological log of every change made for this feature.

## [Unreleased] - 2026-04-25

### Dashboard Improvements

#### Feature 1: Clients Tab
- **New file: `backend/src/controllers/clientController.js`** — paginated client list endpoint with search by name/mobile/email/nationalId (`Op.iLike`). Excludes `passwordHash` from response.
- **`backend/src/routes/stats.js`** — added `GET /api/stats/clients` route (auth + support/admin role).
- **`frontend/src/app/dashboard/page.tsx`** — added `'clients'` to `Tab` type, new "کاربران" tab button, new `ClientsPanel` component with search input, paginated table (name, mobile, email, KYC status chip, registration date). Clicking a row opens `CustomerDrawer`.

#### Feature 2: Date/Time on List Items
- **`frontend/src/app/dashboard/page.tsx`** — KYC, Ticket, and Chat list items now display `formatMessageTime()` timestamp. Chat uses `lastAt` (last message time) with `createdAt` fallback.

#### Feature 3: Clickable Audit Log Entries
- **`backend/src/controllers/statsController.js`** — audit log endpoint now batch-fetches related entities (Ticket subject + client name, ChatRoom client name, Kyc user name) and returns them as `entityInfo` on each audit item.
- **`frontend/src/app/dashboard/page.tsx`** — `AuditPanel` rows are now clickable: clicking navigates to the corresponding tab (KYC/Tickets/Chat) and auto-selects the entity. Details column shows formatted human-readable info instead of raw JSON. Added `jumpTo` state at Dashboard level with `jumpToId`/`clearJump` props propagated to KYC and Chat panels. Ticket panel reuses existing `pendingTicketId` mechanism.

### Codebase Cleanup (Non-functional)

#### Backend

- **Removed unused `path` import** from `backend/src/controllers/kycController.js` — `require('path')` was imported but never used.
- **Removed unused `path` import** from `backend/src/controllers/ticketController.js` — same issue.
- **Added missing semicolons** in `backend/src/controllers/kycController.js` (line 6: `require('../lib/storage')`) and `backend/src/controllers/ticketController.js` (line 5: same).
- **Standardized Socket.IO variable naming** in `kycController.js` — changed `io3` to `io` in `submit()`, removed redundant `io2` declaration in `review()` (reuses existing `io` variable).
- **Standardized Socket.IO variable naming** in `ticketController.js` — changed `io0` to `io` in `create()`, changed `io3` to `io` in `setStatus()`.
- **Fixed missing null check** in `ticketController.js` `reply()` — `io.emit('dashboard:update')` on line 134 was called without checking if `io` exists (could crash if Socket.IO not initialized). Wrapped both socket emissions in a single `if (io)` block. Also added missing semicolon.

#### Frontend

- **Fixed missing semicolon** in `frontend/src/app/ticket/page.tsx` — `useRef<HTMLDivElement>(null)` was missing trailing semicolon.
- **Removed extra blank lines** in `frontend/src/app/ticket/page.tsx` — double blank line after `threadRef` declaration, trailing whitespace on line 51, trailing empty line at end of file.
- **Cleaned `tsconfig.json` excludes** — removed references to non-existent `src/components/ClientList.tsx` and `**/ClientList.tsx` from the exclude array.
