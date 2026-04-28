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
