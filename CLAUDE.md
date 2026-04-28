# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Roco KYC — a full-stack Know Your Customer platform for Roco Broker. Persian/RTL interface with dark/light theme support.

## Repository Structure

Monorepo with two independent packages:
- `backend/` — Express.js + Sequelize (plain JavaScript, Node.js 18+)
- `frontend/` — Next.js 14 App Router + React 18 + TypeScript

## Development Commands

### Backend
```bash
cd backend
npm install
npm run dev          # nodemon on :4000
npm run make:support # seed support@roco.local / support123
npm start            # production
```

### Frontend
```bash
cd frontend
npm install
npm run dev          # next dev --turbo on :3000
npm run build        # production build
npm start            # production server on :3000
```

No test framework or linter is configured.

## Environment Variables

**Backend** (`backend/.env`): `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` (required). Optional: `PORT` (default 4000), `JWT_EXPIRES` (default 7d), Hamkaran SMS keys, Parspack S3 keys, SMTP config.

**Frontend** (`frontend/.env`): `NEXT_PUBLIC_API_URL` (default `http://localhost:4000`).

## Architecture

### Backend (MVC)
- **Routes** → **Controllers** → **Models** (Sequelize)
- `src/routes/` — Express route definitions
- `src/controllers/` — authController, kycController, ticketController, chatController, statsController, passwordResetController
- `src/models/` — Sequelize models (User, Kyc, Ticket, TicketReply, ChatRoom, ChatMessage, OtpCode, PasswordReset, AuditLog)
- `src/middleware/` — auth (JWT + role), upload (Multer), rateLimiter, fileValidator, validate
- `src/lib/` — email (nodemailer), hamkaran (SMS/OTP), storage (S3/local), audit logging
- `src/sockets/chat.js` — Socket.IO real-time events

### Frontend (Next.js App Router)
- `src/app/` — Pages: `/` (landing), `/kyc`, `/client-login`, `/login`, `/dashboard`, `/ticket`, `/chat`, `/forgot-password`, `/reset-password`
- `src/components/` — Header, Form, ThemeToggle, PasswordInput, Avatar, Loading, NotificationBell, CustomerDrawer
- `src/lib/api.ts` — Fetch wrapper with JWT injection and 401 redirect
- `src/lib/validate.ts` — Persian phone, national ID checksum, name, email validators
- Path alias: `@/*` → `./src/*`

### Database
PostgreSQL with Sequelize ORM. Auto-sync in dev (`sequelize.sync({ alter: true })`), no migrations configured yet. All tables use UUIDs and snake_case columns.

### Auth Flow
JWT-based. Roles: `client`, `support`, `admin`. Clients register via mobile+OTP then login with email+password. Support/admin login at `/login`. Tokens stored in `localStorage`, sent as `Authorization: Bearer`.

### Real-time
Socket.IO for live chat and dashboard updates. JWT auth in handshake.

### File Uploads
Multer middleware, 10MB limit. Images (PNG/JPEG/WebP) for KYC docs. Storage: local disk (`backend/uploads/`) or Parspack S3.

### Styling
Tailwind CSS + CSS custom properties for theming. Self-hosted Estedad font (Persian) in `public/fonts/`. RTL layout (`dir="rtl"` in root layout). Theme toggle with inline script to prevent flash.

## API Response Format
```json
{ "ok": true, "data": ... }
{ "error": "Persian error message" }
```

## Key Conventions
- Backend is plain JavaScript (not TypeScript)
- Frontend uses TypeScript with strict mode
- Persian/Farsi user-facing strings throughout
- Rate limiting: login 5/15min, register 3/hr, general 100/min
- Audit logging for KYC reviews and sensitive actions

## Changelog
- **Always update `CHANGELOG.md`** in the project root whenever you make any change to the codebase. Document what was changed, which files were affected, and why.

## Workflow

This project tracks open items in `pending-work.md` (project root). Treat
that file as the source of truth for what's outstanding. Follow this loop
on every session:

### 1. At the start of any non-trivial request

Read `pending-work.md` first. If the user's request matches an open item,
**confirm with the user** before starting ("looks like this is item N from
`pending-work.md` — start there?"). If it doesn't match anything open,
proceed normally.

### 2. When the user gives a list of changes

If the user proposes more than one change in a single message — a
multi-item list, a feature with sub-tasks, a triage of bugs — **add the
items to `pending-work.md` *before* writing any code**. Read the resulting
list back to the user for confirmation, then start work. Single one-off
asks ("fix this typo", "rename X to Y") don't need to be tracked.

### 3. As each item completes

The moment an item is finished, do two things in the same turn:

1. Remove it from `pending-work.md` (or mark it done and prune later — but
   don't let stale "claimed done" entries linger; the previous round
   showed how that misleads the next session).
2. Add an entry to `CHANGELOG.md` describing what changed, the files
   touched, and *why*. Per the existing changelog convention, group under
   the current `[Unreleased] - YYYY-MM-DD` heading.

Don't batch the cleanup to the end of the session — do it per item.

### 4. Verifying "done"

A static read of the code is **not enough** to call something done. If an
item changes user-facing behaviour, exercise it in the dev server (or at
minimum walk the full request/response path file-by-file) before marking
it complete. Static grep-and-trust is what produced the disputed 1/3/5
items in `pending-work.md`.
