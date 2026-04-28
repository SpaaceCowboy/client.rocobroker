# Roco KYC Landing

A Next.js + Node.js + PostgreSQL full-stack implementation of the Roco Broker KYC landing page (Persian / RTL), designed as a fallback for clients when international internet access is disrupted.

## Features

- Two KYC flows (existing Roco client / new registration)
- Email + password authentication (set during KYC, used for all future logins)
- ID card + selfie uploads
- Conditional landing: contact info before KYC, full services (chat + tickets) after
- Client ticket system with replies + status escalation to tech team
- Real-time chat between clients and support (Socket.IO + JWT)
- Support dashboard: KYC review queue, ticket management, live chat rooms
- Returning-client login via email + password
- Dark / light theme toggle with persistence (no flash on page load)


## Authentication

The app uses classic **email + password** auth — no OTP, no SMS gateway needed.

**New users:** The KYC form collects email + password + confirm password alongside the rest of the hijack-proof fields (national ID, address, etc.). On submission the backend hashes the password with bcrypt, creates the user, issues a JWT, and immediately accepts the uploaded ID documents. The user is logged in the moment KYC completes.

**Returning users:** `/client-login` takes email + password. The same credentials entered during KYC work here. On success a JWT is issued and the landing page shows the full services menu (chat, tickets, contact info).

**Support / admin:** `/login` — same email + password mechanism, unchanged from before.

**Password rules:**
- Minimum 8 characters
- Must match the confirm field during registration
- Stored as a bcrypt hash (cost factor 10)

**Endpoints:**
- `POST /api/auth/register` — creates a client account + returns JWT (called by both KYC forms)
- `POST /api/auth/client-login` — client login
- `POST /api/auth/login` — support/admin login
- `GET  /api/auth/me` — returns the current user from the JWT

Timing-safe credential checks: `clientLogin` always performs a bcrypt compare (even when no user matches) to prevent email enumeration via response-time analysis.

## Stack

- **Frontend:** Next.js 14 (App Router, TypeScript), Tailwind CSS, Vazirmatn (via `next/font`), Socket.IO client
- **Backend:** Node.js, Express, Sequelize, Socket.IO, JWT, Multer, bcrypt — controllers/routes/models structure
- **Database:** PostgreSQL 14+

## PostgreSQL Setup (no Docker)

Install Postgres natively on your machine:

```bash
# macOS
brew install postgresql@16
brew services start postgresql@16
createdb roco_kyc

# Ubuntu / Debian
sudo apt install postgresql
sudo -u postgres createdb roco_kyc

# Windows
# Use the official installer from postgresql.org, then create the DB via pgAdmin or:
#   createdb -U postgres roco_kyc
```

Set `DATABASE_URL` in `backend/.env`:

```
DATABASE_URL=postgresql://YOUR_USERNAME@localhost:5432/roco_kyc
```

On macOS / Linux with default local trust auth no password is needed. On Windows you'll typically need `postgresql://postgres:YOUR_PASSWORD@localhost:5432/roco_kyc`.

On first boot the backend auto-creates all 6 tables via `sequelize.sync({ alter: true })`. For production, replace this with a real migration tool (`umzug` or `sequelize-cli`).

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env     # edit DATABASE_URL, JWT_SECRET
npm install
npm run make:support     # creates default support@roco.local / support123
npm run dev              # starts on :4000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev              # starts on :3000
```

Visit http://localhost:3000

## Creating Support Users

You have **three options** for creating support/admin accounts:

### Option 1 — CLI (recommended)

```bash
cd backend

# Default support user
npm run make:support

# Custom email + password
node src/seed-support.js you@roco.broker MySecurePass123

# Create as admin
node src/seed-support.js boss@roco.broker MySecurePass123 admin
```

The script is idempotent — running it again with the same email **updates** the password and role rather than erroring.

### Option 2 — psql directly

```bash
psql roco_kyc

-- Generate a hash first in node:
--   require('bcryptjs').hashSync('yourPassword', 10)

INSERT INTO users (
  id, role, email, mobile, mobile_verified, flow,
  password_hash, first_name, last_name, kyc_status,
  created_at, updated_at
) VALUES (
  gen_random_uuid(),
  'support',
  'you@roco.broker',
  '0000000001',
  true,
  'new',
  '$2a$10$...',
  'Your',
  'Name',
  'not_submitted',
  NOW(),
  NOW()
);
```

Note the `snake_case` column names — Sequelize is configured with `underscored: true`, so `mobileVerified` in JS becomes `mobile_verified` in the database.

### Option 3 — Promote an existing client

If a user has already completed KYC, you can promote them to support:

```bash
psql roco_kyc

UPDATE users
SET role = 'support', password_hash = '$2a$10$...'
WHERE mobile = '09120000000';
```

They can then log in via `/login` with their email + the new password.

## Theme Toggle

The app ships with both dark and light themes. The toggle lives in the header (sun/moon icon), persists via `localStorage`, and is applied **before paint** by an inline script in `<head>` — so there's no flash of the wrong theme on reload.

Both themes are defined as CSS variable sets in `globals.css`:
- `:root, [data-theme='dark']` — default (lime accent on near-black)
- `[data-theme='light']` — warm paper background, deep olive accent

Every component (buttons, sheets, inputs, chips, chat bubbles) reads from these variables, so adding a third theme is a matter of defining a new `[data-theme='...']` block.

## Why is local dev slow on first load?

A few factors and what's been done about them:

1. **Fonts are now self-hosted via `next/font`** — Vazirmatn used to be loaded from a CDN (`jsdelivr`) at runtime, which blocked render until the network round-trip completed. With `next/font/google` the font is fetched once at build time, served from the same origin, and gets `display: swap` automatically. **This was the biggest cause of the slow first paint.** If you've also added Vazirmatn locally via `next/font/local`, you get the same benefit without ever touching the network.

2. **Next.js dev mode is intentionally slower than production.** It compiles each route on first visit (`Compiling /...` messages in the terminal). For a realistic perf check, run `npm run build && npm start` instead — first paint should drop dramatically.

3. **PostgreSQL connection on cold start.** The backend establishes the Postgres connection at boot. If your Postgres instance is remote or under-resourced, the first request after `npm run dev` waits for the connection. Local `brew services` Postgres is essentially instant.

4. **Large client bundles in dev.** Pages that import `socket.io-client` (chat, dashboard) carry extra weight in dev mode. In production these are tree-shaken and minified.

5. **First-time route compilation.** When you click a link to a page you haven't visited yet in this dev session, Next.js compiles it on the fly. After the first visit it's cached.

If you still see slow loads after these changes:

```bash
cd frontend
rm -rf .next        # clear Next's cache
npm run dev
```

Then visit each route once to warm them up.

## Project Structure

```
backend/
  src/
    db.js            Sequelize instance
    models/
      index.js       all 6 models + associations
                     (User, Kyc, Ticket, TicketReply, ChatMessage, OtpCode)
    controllers/     authController, kycController, ticketController, chatController
    routes/          thin routers — wire URL paths to controller methods
    middleware/      auth (JWT), upload (multer)
    sockets/         chat (Socket.IO handler)
    server.js        boot + sequelize.sync + OTP cleanup interval
    seed-support.js
  uploads/           created at runtime (ID card images)

frontend/
  src/
    app/
      page.tsx            landing (conditional public/client states)
      kyc-existing/       existing-client KYC form
      kyc-new/            new-client KYC form
      client-login/       returning-client mobile + OTP login
      login/              support login
      ticket/             client ticket UI
      chat/               client live chat
      dashboard/          support dashboard (3 tabs: KYC + tickets + chat)
      layout.tsx          loads Vazirmatn + inline theme script
      globals.css         design system (dark + light theme variables)
    components/
      Header.tsx          brand mark + site header (with theme toggle)
      ThemeToggle.tsx     dark/light switcher
      Form.tsx            shared FormSection / Field / FileField / OtpStage
    lib/api.ts            fetch wrapper + token storage
```

## Architecture Notes

**Routes are thin.** Every route file under `routes/` is a few lines that imports its controller and wires URLs to handlers. Business logic lives in `controllers/`. This makes it trivial to:

- Unit-test handlers without spinning up Express
- Reuse a handler across multiple routes
- Add middleware (validation, rate limiting) at the route level without bloating handlers

**Design system in CSS.** All visual styling lives as CSS variables and component classes in `globals.css`. Pages reference `var(--accent)`, `.btn-primary`, `.sheet`, etc. — so you can re-skin the entire app by editing one file. Try changing `--accent` in either theme block to any other hex and reload.

## What changed from MongoDB

- **IDs**: now UUIDs instead of ObjectIds. The frontend still reads `_id` everywhere, so controllers attach `_id = id` on every JSON response — the React code is untouched.
- **Embedded ticket replies** moved to a separate `ticket_replies` table joined via Sequelize associations.
- **`Kyc.data`** is a `jsonb` column, so the same flexible schema works.
- **Chat rooms aggregation** uses `SELECT DISTINCT ON (room)` instead of Mongo's `$group` pipeline.
- **Underscored columns**: Sequelize is configured with `underscored: true`, so `firstName` in JS maps to `first_name` in the DB. Worth knowing if you're writing raw SQL.

## Production Notes

- **Schema sync:** `sequelize.sync({ alter: true })` is dev-only. For production, switch to `umzug` or `sequelize-cli` migrations.
- **File storage:** uploads land on local disk. Swap for S3/MinIO for multi-instance deploys.
- **CORS:** set `CLIENT_ORIGIN` in `.env` to your frontend URL.
- **JWT secret:** absolutely change `JWT_SECRET` before production.
- **Rate limiting:** add `express-rate-limit` on `/api/auth/*` and file uploads.

