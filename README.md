# Roco KYC

Full-stack KYC + support platform for Roco Broker. A Persian/RTL Next.js client paired with an Express/PostgreSQL backend, designed as the fallback portal for clients when international internet access is disrupted.

Originally scoped to the KYC flow, the app has grown into the full client-facing portal and the support team's daily workbench: KYC, tickets, live chat, wallets, social trading enrollments, internal notes, audit logs, and a public academy / content hub.

## Features

### Client-facing
- **KYC** — two flows (existing Roco client / new registration), national-ID + selfie uploads, autosaved drafts, edit-on-rejection.
- **Account area** (`/account`) — tabbed self-service: credentials, profile, wallet, social trading enrollments, KYC status.
- **Tickets** — create, reply, status escalation, unread indicator for new support replies.
- **Live chat** — Socket.IO-backed conversations with support, with assignment handoff and presence in the dashboard.
- **Wallet** — view balance, edit deposit address/network, deposit/withdraw via USDT crypto / TCFlex / exchange ticket prefills.
- **Social trading** — per-provider enrollment, performance stats, profit/fee history.
- **Academy** — public content hub at `/academy` with articles, guides, videos (YouTube + Aparat), and a Persian glossary. SSG + ISR, sitemap/robots, JSON-LD.
- **Theme** — dark / light toggle, persisted, no flash on load.

### Support / admin
- **Sidebar-driven dashboard** — KYC queue, tickets, chat, customers, internal notes (tasks), providers, social trading, academy, audit log.
- **Customer profile page** (`/dashboard/customer/[id]`) — every customer field is editable from one workbench; credentials behind a force-logout flow.
- **Internal notes** — collaborative client-scoped notes with assignment, edit history, "done" pop-ups, per-user unread badges.
- **In-app assignment pop-ups** — toast notifications for ticket transfers, chat handoffs, note assignments, and note completions; offline misses replay on next login.
- **Command palette** — `⌘K` / `Ctrl+K` for cross-entity search; digit shortcuts to switch tabs.
- **Academy editor** — TipTap rich-text editor, draft/publish, featured image, categories, tags, video embeds, SEO panel.
- **Audit log** — every mutation persists actor, action, entity, before/after diff, IP.

### Platform
- **Notifications system** — unified bell + in-app toasts + Socket.IO real-time; 24-hour replay for offline users; per-type filtering.
- **OTP-based mobile verification** for sensitive flows (mobile change, registration).
- **Magic-byte file sniffing** on all uploads; never trusts MIME alone.
- **Atomic concurrency guards** on KYC review and notification read.
- **CSP** on both Express (helmet) and Next.js (`next.config.js`), plus other standard hardening headers.
- **Migrations** via umzug; production never runs `sync({ alter: true })`.

## Stack

- **Frontend** — Next.js 14 (App Router, TypeScript, strict), React 18, Tailwind CSS, lucide-react icons, Socket.IO client, TipTap rich-text editor, Estedad font (self-hosted via `next/font/local`).
- **Backend** — Node.js 18+, Express 4, Sequelize 6, Socket.IO, JWT (`jsonwebtoken`), bcrypt, Multer, sanitize-html, helmet, pino logging, umzug migrations.
- **Database** — PostgreSQL 14+.
- **Storage** — Parspack S3 (or any S3-compatible) for uploads; local disk fallback for dev.
- **Email / SMS** — Nodemailer (SMTP) + Hamkaran SMS gateway for OTP.

## Repository Structure

```
backend/
  migrations/         umzug migrations (timestamped .js)
  src/
    server.js         boot, helmet/CORS/CSP, route mounting, graceful shutdown
    migrate.js        umzug runner (CLI + boot-time)
    logger.js         pino + pino-pretty
    db.js             Sequelize instance
    models/index.js   all 21 models + associations
    controllers/      auth, kyc, ticket, chat, notification, post*, task,
                      provider, socialTrading, wallet, user, client, stats,
                      passwordReset
    routes/           thin URL → controller wiring
    middleware/       auth (JWT + role), upload (Multer), imageUpload,
                      fileValidator (magic-byte sniff), rateLimiter, validate
    sockets/chat.js   Socket.IO handler (JWT auth in handshake)
    lib/              audit, notify, email, hamkaran (SMS), storage (S3),
                      sanitizeHtml, slugify, errors
    seed-support.js   create / promote support+admin users
    seed-academy.js   seed sample academy content
  uploads/            local fallback for file uploads

frontend/
  src/
    app/
      page.tsx                landing (public ↔ client-state aware)
      kyc/                    KYC form (multi-section, autosaved)
      client-login/           client login
      login/                  support/admin login
      forgot-password/        password reset request
      reset-password/         password reset confirm
      ticket/                 client ticket UI
      chat/                   client live chat
      wallet/                 client wallet (balance, deposit, withdraw)
      social-trading/         client social trading dashboard
      account/                tabbed self-service area
      academy/                public content hub
        page.tsx              listing + filters + search
        [slug]/page.tsx       post detail
        category/[slug]/      category listing
        tag/[slug]/           tag listing
        glossary/             alphabet-jump glossary
      dashboard/              support dashboard
        page.tsx              sidebar + panels host
        customer/[id]/        per-customer workbench
      connection-guide/       static help page
      sitemap.ts              sitemap.xml (academy posts/categories/tags)
      robots.ts               robots.txt
      icon.svg                favicon (auto-discovered)
      apple-icon.png          iOS touch icon
      layout.tsx              root layout, fonts, metadata, CSP-safe theme script
      globals.css             design system (CSS variables + Tailwind layers)
    components/
      Header.tsx              public site header
      Form.tsx                shared form primitives (FormSection / Field / FileField)
      Toaster.tsx             toast region (UI2)
      ApiProgress.tsx         top progress bar (UI1)
      DensityToggle.tsx       comfortable/compact UI density
      AssignmentPopup.tsx     in-app assignment toasts
      NotificationBell.tsx    bell + dropdown
      academy/                public-side cards, filters, ToC, JSON-LD
      dashboard/              all sidebar panels + customer drawer
      dashboard/academy/      editor, lists, category/tag panels
    lib/
      api.ts                  fetch wrapper (token + 401 redirect + progress)
      apiProgress.ts          progress event bus
      toast.ts                toast event bus
      format.ts               fa-IR number formatter
      academy.ts              public academy fetchers
      siteUrl.ts              metadata base URL
      validate.ts             Persian phone / national ID / email validators
  next.config.js              CSP + security headers
  public/                     fonts + logo
```

## Architecture

### Backend (MVC)

Routes are thin — every file under `routes/` wires URLs to controller methods, nothing more. Business logic lives in `controllers/`; cross-cutting helpers (audit, notify, storage, sanitization) live in `lib/`.

- **Auth** — JWT with three roles (`client`, `support`, `admin`). Clients log in with email + password (set during KYC). Support/admin log in at `/login`. Tokens live in `localStorage` or `sessionStorage` depending on the "remember me" choice and are sent as `Authorization: Bearer`.
- **Real-time** — Socket.IO with JWT auth in the handshake. Rooms: per-user (`user:<id>`), a `staff` room for dashboard fanout, and per-chat-room. Dashboard, chat, and assignment popups all subscribe.
- **Audit** — every mutation calls `audit({ actorId, action, entity, entityId, details: { before, after }, ip })`. Surfaced in the dashboard's audit panel and per-customer profile.
- **Uploads** — Multer + magic-byte sniff (`file-type`), 10 MB cap on KYC docs, 8 MB on academy images. Stored on Parspack S3 in prod, local disk in dev.
- **Migrations** — umzug. Boot order in prod: `sequelize.sync({ alter: false })` (creates missing tables from models) → `runMigrations()` (applies pending up-migrations). All schema changes after first deploy MUST land as a migration under `backend/migrations/` — see `backend/migrations/README.md`.

### Frontend (Next.js App Router)

- **Server components by default** — academy pages SSG with 60s revalidate; dashboards and client surfaces are client components where they need to be.
- **State** — local component state for most things; URL search params for active tab + selected entity where deep-linkability matters.
- **Forms** — shared `Form.tsx` primitives; KYC and registration use Persian-digit normalization at the validation layer.
- **Styling** — Tailwind on top of a CSS-variable design system (`globals.css`). Every component reads `var(--accent)`, `var(--surface-2)`, etc., so theming or density changes never require code edits.

### Database

PostgreSQL with Sequelize ORM. All tables use UUID primary keys and snake_case columns (`underscored: true`). 21 models in `backend/src/models/index.js`:

| Domain | Models |
| ------ | ------ |
| Identity | `User`, `OtpCode`, `PasswordReset` |
| KYC | `Kyc`, `AuditLog` |
| Support | `Ticket`, `TicketReply`, `ChatRoom`, `ChatMessage` |
| Notifications | `Notification` |
| Wallet | `Wallet` |
| Social trading | `Provider`, `SocialTradingAccount` |
| Internal notes | `Task`, `TaskComment`, `TaskRead`, `TaskBodyRevision` |
| Academy | `Post`, `PostCategory`, `PostTag`, `PostTagLink` |

## Setup

### Local development on this machine

The local setup uses a project-owned PostgreSQL 17 cluster in `.local/postgres`,
listening on `127.0.0.1:55434`, with database `roco_kyc_dev`. It does not use
the system PostgreSQL cluster, Docker, or the production database. Node.js and
PostgreSQL client/server binaries (`pg_config`, `initdb`, `pg_ctl`) are required.
The dependencies are installed from the existing lockfiles with `npm ci`.

From the repository root:

```bash
bash scripts/dev.sh
```

- Frontend: http://localhost:3002 (3000 is already used by another project).
- API: http://localhost:4000/api/health.
- Staff login: http://localhost:3002/login. The generated local admin credentials
  are in `.local/dev-credentials.txt` (private and ignored by Git).

`backend/.env` contains generated local database/JWT secrets.
`frontend/.env.local` overrides the tracked frontend defaults and sets both
browser and server-side API URLs plus the local site URL. Both example files
are included for reference; real secrets and `.local/` stay ignored.
The API, frontend, and private database bind to loopback. Empty Hamkaran, SMTP,
and S3 settings use the existing development fallbacks: OTP codes are returned
as `devCode` in the API response, reset links are returned only in development,
and uploads stay on disk. Logs contain delivery outcomes, not codes or reset links.
Use synthetic contact details while testing these flows.

Ctrl+C stops both app processes. PostgreSQL remains available until stopped:

```bash
bash scripts/dev-db.sh status
bash scripts/dev-db.sh stop
bash scripts/dev-db.sh start
```

The database scripts reuse the existing cluster and do not initialize or erase
data. The launcher rejects database or API settings outside this local setup,
including overrides from exported shell variables. `PG_BIN` can override the
PostgreSQL binary directory if needed. The combined launcher requires Linux
(`setsid`) and Bash. On a new
checkout, follow the manual setup below; the project-owned cluster and admin
credentials are local state and are not included in Git.

### Manual setup on another machine

#### 1. PostgreSQL

```bash
# macOS
brew install postgresql@16 && brew services start postgresql@16
createdb roco_kyc

# Ubuntu / Debian
sudo apt install postgresql
sudo -u postgres createdb roco_kyc
```

#### 2. Backend

```bash
cd backend
cp .env.example .env     # set DATABASE_URL for your DB, JWT_SECRET, CLIENT_ORIGIN
npm ci
npm run make:support     # creates support@roco.local / support123
npm run dev              # nodemon on :4000
```

The template's database URL targets the private local cluster on port 55434.
For the system PostgreSQL instance created above, replace it with your own
local connection URL (normally port 5432 and database `roco_kyc`). Generate a
JWT secret with `openssl rand -hex 48`. Never point a development server at
the production database: development startup automatically alters the schema.

#### 3. Frontend

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3002
```

Visit http://localhost:3002. When changing the frontend port, update
`CLIENT_ORIGIN`, `GUEST_CHAT_ORIGINS`, and `NEXT_PUBLIC_SITE_URL` together.

## Environment Variables

### Backend (`backend/.env`)

| Var | Required | Default | Notes |
| --- | -------- | ------- | ----- |
| `DATABASE_URL` | yes | — | Postgres connection string |
| `JWT_SECRET` | yes | — | Long random string |
| `CLIENT_ORIGIN` | yes (prod) | — | Server refuses to boot in prod without this — no `*` fallback |
| `GUEST_CHAT_ORIGINS` | yes (guest chat) | local frontend origins in dev | Comma-separated portal frontend origins allowed to call the guest-chat API/socket |
| `GUEST_CHAT_SESSION_HOURS` | no | 24 | Guest conversation-token lifetime; capped at 168 hours |
| `GUEST_CHAT_RETENTION_DAYS` | no | 180 | Delete closed guest conversations and contact records after this period |
| `GUEST_CHAT_ATTACHMENT_RETENTION_DAYS` | no | 30 | Delete private guest-chat files after this period from closure |
| `GUEST_CHAT_ABANDONED_DAYS` | no | 7 | Delete guest sessions that never sent a message |
| `GUEST_CHAT_UPLOAD_DIR` | no | `backend/private-chat-uploads` | Must use persistent storage outside the publicly served `uploads/` tree |
| `PORT` | no | 4000 | |
| `HOST` | no | all interfaces | Set to `127.0.0.1` for local-only API access |
| `TRUST_PROXY` | no | `0` in development, `1` in production | Exact proxy hop count or comma-separated trusted proxy addresses/CIDRs; unrestricted `true` is rejected. Match the real forwarding chain. |
| `JWT_EXPIRES` | no | 7d | |
| `NODE_ENV` | no | development | Triggers prod-only paths (migrations not sync, CSP, etc.) |
| `UPLOAD_DIR` | no | `backend/uploads` | Local fallback when S3 not configured |
| S3 keys | no | — | `S3_*` — Parspack-compatible |
| SMTP keys | no | — | `SMTP_*` — Nodemailer |
| Hamkaran keys | no | — | SMS gateway for OTP |

### Frontend (`frontend/.env.local` locally, deployment environment in production)

| Var | Required | Default |
| --- | -------- | ------- |
| `NEXT_PUBLIC_API_URL` | yes (prod) | `http://localhost:4000` |
| `NEXT_PUBLIC_SITE_URL` | no | inferred for academy SEO |
| `INTERNAL_API_URL` | no | `NEXT_PUBLIC_API_URL` | Server-side academy fetches; `http://backend:4000` in Docker |

Production build fails loud if `NEXT_PUBLIC_API_URL` is missing.

## WordPress Guest Chat

The public guest-chat widget is self-hosted and does not depend on Cloudflare or another third-party service. Visitors provide their name, email, and phone number, then enter the existing support chat queue under a clearly marked guest identity.

After deploying the frontend and backend migration, add this snippet to WordPress (replace the portal origin if needed):

```html
<script
  src="https://client.rocobroker.ir/roco-chat-widget.js"
  data-portal="https://client.rocobroker.ir"
  defer
></script>
```

The widget iframe is accepted only from `rocobroker.ir` and `www.rocobroker.ir`. Public-form protection is self-hosted: origin allowlisting, start/session rate limits, an invisible honeypot, minimum completion time, expiring random guest tokens, and socket message throttling.

Guest attachments are limited to validated PNG, JPEG, WEBP, and PDF files up to 5 MB. They are stored outside the public uploads route and served only after guest-session or staff authorization. The default retention schedule deletes attachments 30 days after closure, closed conversations/contact records after 180 days, and empty abandoned sessions after 7 days. Review these defaults against your own legal and regulatory obligations before production use.

## Emergency Client Import

The emergency client migration is a backend-only CLI workflow. It reads the first worksheet of an `.xlsx` file with the headers `ID`, `Email`, `Phone Number`, `KYC Status`, and `Name`. Dry-run is the default and writes masked JSON/CSV reports under `backend/import-reports/`.

```bash
cd backend

# Validate, classify, and check conflicts without writing users
npm run import:emergency-clients -- --file /secure/path/clients.xlsx --batch-id disruption-2026-01

# Apply only after reviewing the dry-run report and confirming the dev database name
EMERGENCY_IMPORT_PASSWORD='set-through-a-secret' npm run import:emergency-clients -- \
  --file /secure/path/clients.xlsx \
  --apply \
  --batch-id disruption-2026-01 \
  --confirm-database roco_kyc_dev
```

Only rows whose KYC status normalizes to `Approved` and whose phone is in the Iranian `+98 9xxxxxxxxx` source format are eligible. Existing email, mobile, or external-ID matches are skipped and reported; the importer never updates existing users. Apply mode creates approved clients with mandatory first-login OTP and password replacement.

## Creating Support Users

### Option 1 — CLI (recommended)

```bash
cd backend

# Default support user
npm run make:support

# Custom email + password
node src/seed-support.js you@roco.broker MySecurePass123

# Create as admin
node src/seed-support.js boss@roco.broker MySecurePass123 admin

# With avatar
node src/seed-support.js you@roco.broker pass support https://.../avatar.jpg
```

The script is idempotent — running it again with the same email updates the password and role rather than erroring.

### Option 2 — Promote an existing client

```sql
psql roco_kyc
UPDATE users SET role = 'support', password_hash = '<bcrypt-hash>'
WHERE email = 'someone@example.com';
```

The user can then log in via `/login`.

## Seeding Academy Content

```bash
cd backend
node src/seed-academy.js                  # uses first admin/support as author
node src/seed-academy.js you@roco.broker  # specific author
```

The script is idempotent (post slugs are unique) and creates categories, tags, and one post of every type. **Note**: featured images in the seed currently hot-link to Unsplash; mirror to S3 or remove before relying on them in prod.

## API Response Format

```json
{ "ok": true, "data": ... }
{ "error": "Persian error message" }
```

Status codes follow the obvious convention (4xx for caller errors, 5xx for server errors). Error responses never echo the underlying exception message in production.

## Security

- **JWT** with role gates on every mutation route.
- **Authentication limits** — shared PostgreSQL counters, independent account/IP and operation budgets. Successful password logins and malformed inputs do not count as failed passwords. Each OTP allows five wrong guesses across all devices and can succeed once, including under concurrent requests. General API traffic retains its separate 100/min/IP limit.
- **CSP** on both API responses (helmet) and frontend documents (Next.js `headers()`).
- **`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`** all set.
- **Magic-byte file sniffing** on all uploads; MIME never trusted alone.
- **HTML sanitization** on academy post bodies via sanitize-html allowlist; iframe src restricted to YouTube + Aparat.
- **Atomic concurrency guards** on KYC review (conditional update on `status='pending'`) and notification read.
- **Audit log** with before/after diffs for every sensitive mutation.
- **No plaintext secrets** in `Kyc.data` (an explicit field allowlist enforces this; SEC1 prod scrub still required if upgrading from <2026-05-14).

## Authentication policy

Default allowances:

| Operation | Account/challenge allowance | IP allowance |
| --- | --- | --- |
| Password login | 10 failed passwords / 15 minutes | 60 failed passwords / 15 minutes |
| Registration | 3 requests per mobile / 5 minutes | 30 requests / hour |
| OTP issuance | 3 codes per user / 5 minutes, including implicit onboarding codes | 60 explicit send requests / hour; 300 total SMS issues / hour across flows |
| OTP verification | 5 wrong guesses per code, then request a new code | 120 requests / 15 minutes |
| Password recovery | 3 requests per normalized email / 15 minutes | 60 requests / hour |
| Password reset | Single-use expiring token | 60 requests / 15 minutes |

Deploy the backend migration `202610191200-authentication-security.js` with this
release (production startup applies it automatically). It adds shared throttle
counters and `users.session_version` without deleting customer data. Existing
JWTs remain valid until the user's next credential change; resets and credential
changes then invalidate previous HTTP and Socket.IO sessions. Explicit migration
rollback discards counters and session-revocation state, so coordinate any rollback
with session expiry/sign-out. The throttle keys are HMACs, not raw emails/IPs.

`TRUST_PROXY` must match the actual production proxy chain. The existing one-hop
production default is retained; no extra proxies or client-supplied IP headers
are blindly trusted. `backend/.env.example` uses `0` for direct localhost access.

SMTP and SMS credentials are required for real delivery in production. Missing
configuration and delivery failures now return an error instead of pretending
to send a message; failed-delivery OTP/reset tokens are invalidated. Delivery
calls have bounded timeouts and no automatic retries after ambiguous outcomes.

## Theme Toggle

The app ships with both dark and light themes. The toggle lives in the header (sun/moon icon), persists via `localStorage`, and is applied **before paint** by an inline script in `<head>` — no flash on reload.

Both themes are defined in `globals.css`:

- `:root, [data-theme='dark']` — default (lime accent on near-black)
- `[data-theme='light']` — warm paper background, deep olive accent

Adding a third theme is a matter of defining a new `[data-theme='...']` block.

## Development Notes

- **Regression tests** use Node's built-in test runner; no test dependency was added. Install both packages first (integration tests use the existing frontend Socket.IO client). Run `cd backend && npm test` for field validation. To also run real HTTP/Socket.IO/database tests, set `TEST_DATABASE_URL` to an explicitly selected local PostgreSQL database whose name ends in `_test`. The test database needs schema-creation permissions; synthetic test accounts are removed afterward. SMS, email delivery, audit output, and notifications are replaced with test doubles. No linter is configured.
- **No CLAUDE.md is enforced via hooks.** Conventions live in `CLAUDE.md` at the repo root and in `~/.claude/CLAUDE.md` for global preferences.
- **Pending-work tracker** in `pending-work.md` is the source of truth for what's open. Every shipped item gets a CHANGELOG entry under the current `[Unreleased] - YYYY-MM-DD` heading.

## Production Checklist

Before cutting a release:

- [ ] `CLIENT_ORIGIN` set in backend env (server will refuse to boot otherwise).
- [ ] `TRUST_PROXY` matches the actual production forwarding chain; use explicit trusted addresses/CIDRs or the verified hop count.
- [ ] `GUEST_CHAT_ORIGINS` includes the deployed portal frontend origin when guest chat is enabled.
- [ ] `NEXT_PUBLIC_API_URL` set at frontend build time.
- [ ] `JWT_SECRET` rotated to a strong random value.
- [ ] S3 credentials wired (don't rely on local disk in prod).
- [ ] SMTP + Hamkaran credentials wired if you need email + SMS.
- [ ] All pending migrations applied (`npm run migrate:status`).
- [ ] SEC1 KYC plaintext-password scrub run on prod once (`UPDATE kyc SET data = data - 'password' - 'passwordConfirm' WHERE data ? 'password';`) — if upgrading from pre-2026-05-14.
- [ ] CSP doesn't break any third-party integration (check browser console after deploy).
- [ ] Verify favicon serves at `/favicon.ico` (Next picks up `app/icon.svg`).

### Local UI review accounts

Run `node scripts/local-review.cjs` from the project root to create/reset the
synthetic admin and client accounts. It refuses any environment except the
isolated development database at `127.0.0.1:55434/roco_kyc_dev`. The generated
review credentials are in ignored `.local/local-review-accounts.json`.
Rerunning resets these test passwords and revokes their previous sessions.

Set `NEXT_PUBLIC_LOCAL_REVIEW=true` in `frontend/.env.local` for direct
email/password client login with the phone-OTP option hidden. This presentation
flag is ignored in production. The test accounts have no OTP/onboarding
requirement; normal server OTP behavior for other accounts/flows is retained.

Admin login: `http://localhost:3002/login`. Client login:
`http://localhost:3002/client-login`. The client is KYC-approved and has a
synthetic balance/account for visual review; these are not real funds.
