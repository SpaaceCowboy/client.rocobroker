# Social Trading & Platform Wallet — Spec

This document captures the agreed design for the Social Trading feature and the
companion Platform Wallet. It also keeps a running log of every change made to
the codebase as the feature is built out, in chronological order.

---

## 1. Overview

A new client-facing feature that lets KYC-approved users:

1. Hold a **platform balance** (USDT) on a per-user platform wallet.
2. Optionally enroll in a **Social Trading** programme run by a provider
   (currently only "آقای حیاتی" / Mr Hayati). When enrolled, the user has a
   second balance plus a PnL figure attached to that programme.
3. Deposit USDT to the platform via QR codes on three networks
   (ERC20 / TRC20 / BEP20).
4. Withdraw USDT only back to the same wallet they originally deposited from
   (network + address locked together).
5. Submit deposit receipts and withdrawal requests through the existing
   ticket system.

All money movement is **manual** — support reads receipts in tickets and
adjusts balances by hand. There is no on-chain integration, no webhooks, no
automatic confirmation.

---

## 2. Data model

### `Wallet` (one row per user)

| Field            | Type                              | Notes                                              |
| ---------------- | --------------------------------- | -------------------------------------------------- |
| `id`             | UUID PK                           |                                                    |
| `userId`         | UUID FK → User, **unique**        | one wallet per user                                |
| `network`        | ENUM `erc20` / `trc20` / `bep20`  | locked once set                                    |
| `address`        | STRING                            | locked once set                                    |
| `platformBalance`| DECIMAL(20,8), default 0          | only support edits                                 |
| `notes`          | TEXT, nullable                    | support-internal                                   |

- User can self-create the row (pick network, paste address).
- After save, user cannot edit — must open a ticket. Support edits directly.

### `SocialTradingAccount` (one row per user per provider)

| Field      | Type                                                   | Notes                                  |
| ---------- | ------------------------------------------------------ | -------------------------------------- |
| `id`       | UUID PK                                                |                                        |
| `userId`   | UUID FK → User                                         |                                        |
| `provider` | ENUM `hayati` (default), extensible                    | only Hayati for now                    |
| `status`   | ENUM `inactive` / `active` / `suspended`               | user enrolls → `inactive`; support flips to `active` |
| `balance`  | DECIMAL(20,8), default 0                               | support-only, ~24h cadence             |
| `pnl`      | DECIMAL(20,8), default 0                               | support-only, ~24h cadence             |
| `notes`    | TEXT, nullable                                         | support-internal                       |

Unique constraint on `(userId, provider)`.

### `Ticket` (extended)

- Existing `category` ENUM gets `deposit` and `withdraw` added.
- New `source` STRING (`platform` | `social_trading`), nullable — only set
  when category is `deposit` or `withdraw`.

---

## 3. Backend API

Base path `/api`.

### Wallet

| Method | Path                      | Auth                      | Purpose                                             |
| ------ | ------------------------- | ------------------------- | --------------------------------------------------- |
| GET    | `/wallet/me`              | client                    | Returns own wallet (or `null`) + deposit-address config |
| POST   | `/wallet/me`              | client (KYC approved)     | Self-service create (network + address). Once.      |
| GET    | `/wallet/deposit-addresses` | any auth                | Returns the three platform deposit addresses (env). |
| GET    | `/wallet/user/:id`        | support / admin           | Read any user's wallet                              |
| PATCH  | `/wallet/user/:id`        | support / admin           | Edit network, address, balance, notes               |

### Social Trading

| Method | Path                            | Auth                  | Purpose                                |
| ------ | ------------------------------- | --------------------- | -------------------------------------- |
| GET    | `/social-trading/me`            | client                | Own account (auto-creates `inactive`)  |
| POST   | `/social-trading/me/enroll`     | client (KYC approved) | Mark intent to enroll (`inactive` → support flips to `active`) |
| GET    | `/social-trading/user/:id`      | support / admin       |                                        |
| PATCH  | `/social-trading/user/:id`      | support / admin       | Edit status, balance, pnl, notes       |

### Tickets

Existing endpoints reused. The frontend deep-links to `/ticket?category=deposit&source=platform` (etc.) so the form opens pre-filled.

### Auth gates

- Client routes require `req.user.kycStatus === 'approved'`. Otherwise
  `403 { error: 'احراز هویت لازم است' }`.

### Audit + sockets

- Every support edit writes an `AuditLog` entry
  (`action: 'wallet.update'` or `'social_trading.update'`).
- Each edit emits `io.emit('dashboard:update', { type: 'wallet' | 'social_trading' })`.

---

## 4. Frontend

### Pages

- `/social-trading` — main feature page; embeds account summary, deposit,
  withdraw, and add-wallet sections, plus disclaimers.
- `/wallet/deposit` — deep-link target opened from the header widget; shows
  three networks, addresses, QRs, and a CTA to send the receipt via ticket.
- `/wallet/withdraw` — deep-link target; locked source-wallet display, source
  picker (platform / social trading), amount input, "send ticket" button.

### Header widget

- Visible to all logged-in clients.
- KYC-approved → shows two balances + "واریز" / "برداشت" buttons that open
  `/wallet/deposit` and `/wallet/withdraw` in a new browser tab.
- KYC not approved → shows a "تکمیل احراز هویت" CTA instead.

### Ticket form integration

- `/ticket` reads `?category` and `?source` query params and pre-fills
  the form. The withdrawal flow encodes the amount into the ticket body
  template so support sees a fixed amount.

### CustomerDrawer (support tooling)

- New collapsible "کیف‌پول" section: view/edit network, address,
  platform balance, notes.
- New collapsible "سوشال تریدینگ" section: view/edit status, balance, pnl,
  notes — per provider.

---

## 5. Persian copy (key strings)

- "این روش فقط برای کیف‌پول‌های ایرانی معتبر است. اگر از کیف‌پول بین‌المللی
  استفاده می‌کنید، از طریق پلتفرم اصلی واریز/برداشت کنید."
- "تراز و سود/زیان توسط پشتیبانی هر ۲۴ ساعت یک‌بار به‌روزرسانی می‌شود."
- "برداشت فقط به همان کیف‌پولی که از آن واریز کرده‌اید امکان‌پذیر است."
- "پس از واریز، رسید را از طریق تیکت ارسال کنید."

---

## 6. Environment variables (backend)

- `SOCIAL_TRADING_WALLET_ERC20`
- `SOCIAL_TRADING_WALLET_TRC20`
- `SOCIAL_TRADING_WALLET_BEP20`

These three addresses are the platform's receiving wallets. Same addresses
are used for both platform-balance deposits and social-trading deposits
(the user picks which balance to credit when they submit the receipt
ticket; support confirms).

---

## 7. Change log

A running, chronological log of every file added or modified while building
this feature. Maintained alongside `CHANGELOG.md`.

### 2026-04-27 — Initial scaffolding

**Backend**

- `backend/src/models/index.js`
  - Added `Wallet` model (per-user, locked network + address, platform balance).
  - Added `SocialTradingAccount` model (per provider, status, balance, pnl).
  - Extended `Ticket.category` ENUM with `deposit` and `withdraw`.
  - Added `Ticket.source` STRING column (`platform` | `social_trading`).
  - Added associations `User.hasOne(Wallet)` and `User.hasMany(SocialTradingAccount)`.
- `backend/src/controllers/walletController.js` — new file. `getMine`,
  `createMine`, `depositAddresses`, `getByUserId`, `updateByUserId`. Audit
  logging + dashboard socket emit on edits.
- `backend/src/controllers/socialTradingController.js` — new file.
  `getMine`, `enrollMine`, `getByUserId`, `updateByUserId`. Same audit +
  socket pattern.
- `backend/src/routes/wallet.js` — new file. Mounts the wallet endpoints.
- `backend/src/routes/socialTrading.js` — new file. Mounts the social
  trading endpoints.
- `backend/src/server.js` — mounted `/api/wallet` and `/api/social-trading`.

**Frontend**

- `frontend/package.json` — added `qrcode.react` dependency for QR code
  rendering.
- `frontend/src/app/social-trading/page.tsx` — new file. Main page with
  KYC gate, account summary, embedded deposit/withdraw/add-wallet
  sections, disclaimers, enroll button.
- `frontend/src/app/wallet/deposit/page.tsx` — new file. Deep-link target
  with three networks, addresses, QRs, ticket CTA.
- `frontend/src/app/wallet/withdraw/page.tsx` — new file. Locked source
  wallet, source picker, amount input, ticket CTA.
- `frontend/src/components/Header.tsx` — added `WalletWidget`, included
  in `SiteHeader`.
- `frontend/src/components/CustomerDrawer.tsx` — added wallet and social
  trading edit sections.
- `frontend/src/app/ticket/page.tsx` — reads `?category`, `?source`,
  `?body` query params to pre-fill the new-ticket form.
