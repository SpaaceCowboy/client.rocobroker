# Changelog

All notable changes to this project will be documented in this file.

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
