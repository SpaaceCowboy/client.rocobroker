# Session Changelog — 12-item batch

Every change is numbered to match the request list. Grep for `#N` in source to find touchpoints.

---

## #1 — Fix double-send in live chat

**Root cause**: `chat/page.tsx` was optimistically appending the sent message to local state AND receiving the same message back via the socket broadcast. Support only saw one copy because they only received the broadcast.

**Fix**: Remove the optimistic append. The socket round-trip is the single source of truth. Messages appear for both sides when the server broadcasts.

**Files touched**:
- `frontend/src/app/chat/page.tsx` — removed local append in `send()`

**Rollback**: In `send()`, re-add `setMessages((prev) => [...prev, { ...localMsg }])` before the `socket.emit('message', ...)` call.

---

## #2 — Support avatar (b-lite)

**Scope**: Database column + seed flag now. Upload UI deferred to a later focused session.

**Changes**:
- Added `avatar_url` column to `users` (nullable varchar)
- `seed-support.js` now accepts optional 4th arg: avatar URL
- `authController.sanitize()` now includes `avatarUrl` in user JSON
- Chat bubbles (both client `/chat` and dashboard `ChatPanel`) display avatar when sender is support; fall back to initials circle

**New component**: `frontend/src/components/Avatar.tsx` — renders `<img>` if `src` provided, else colored circle with initials.

**Files touched**:
- `backend/src/models/index.js` — add column
- `backend/src/controllers/authController.js` — include in sanitize
- `backend/src/seed-support.js` — 4th CLI arg
- `frontend/src/components/Avatar.tsx` — new file
- `frontend/src/app/chat/page.tsx` — render avatar on support messages
- `frontend/src/app/dashboard/page.tsx` — ChatPanel shows client avatar too (initials)

**Rollback**: Drop the column (backend auto-alters on next boot if you remove the field), delete `Avatar.tsx`, revert chat components to plain bubbles.

**To set a support avatar now**:
```bash
node src/seed-support.js support@roco.local mypass support https://i.pravatar.cc/150?u=support
```

---

## #3 — Timestamps on chat messages

**Behavior**:
- Messages less than 1 minute old: "همین الان"
- Less than 1 hour: "N دقیقه پیش"
- Same day: absolute time "۱۴:۳۲"
- Older: full date "۱۴۰۳/۰۲/۱۵ ۱۴:۳۲"
- Persian numerals throughout

**Files touched**:
- `frontend/src/lib/time.ts` — new `formatMessageTime(date)` helper
- `frontend/src/app/chat/page.tsx` — render timestamp under each bubble
- `frontend/src/app/dashboard/page.tsx` — same for ChatPanel and ticket threads

**Rollback**: Delete `lib/time.ts`, remove the `<span className="msg-time">` elements.

---

## #4 — Visual + sound notifications

**Behavior**:
- Unread message badge on chat/ticket nav links (client side) and sidebar items (dashboard)
- Browser tab title flashes "(N) روکو بروکر" when unfocused
- Soft "ding" sound (generated via Web Audio API, no file needed)
- Mute toggle in header (persists in localStorage)
- Sound on by default

**Implementation note**: Sound is generated with `AudioContext` + oscillator — zero file assets, plays a 0.15s 880Hz sine with fade. Browsers require user interaction before audio works, so the first message after page load may be silent. Subsequent messages play normally.

**Files touched**:
- `frontend/src/lib/notify.ts` — new: `playDing()`, `updateTitleBadge(count)`, `useMuted()`
- `frontend/src/components/MuteToggle.tsx` — new: bell/bell-off icon in header
- `frontend/src/components/Header.tsx` — include MuteToggle
- `frontend/src/app/chat/page.tsx` — trigger notification on incoming messages when tab unfocused
- `frontend/src/app/dashboard/page.tsx` — same, plus unread counts on sidebar rows
- `frontend/src/app/ticket/page.tsx` — same for ticket replies

**Rollback**: Delete `notify.ts` and `MuteToggle.tsx`, remove the imports from the three pages and Header.

---

## #5 + #7 — Status colors for tickets and KYC

**Palette** (muted, 3–4 colors max, works in both themes):
- `open` / `pending`: amber (waiting)
- `in_progress`: blue (active work)
- `escalated_tech`: purple (elevated)
- `resolved` / `approved`: green (done, positive)
- `closed` / `rejected`: red-gray (done, negative)

Colors appear as a left-border accent on list items + a matching chip in the detail view. No rainbow; each color is desaturated to sit quietly in the dark theme and gently in the light theme.

**Files touched**:
- `frontend/src/app/globals.css` — new CSS variables: `--status-pending`, `--status-active`, `--status-elevated`, `--status-done`, `--status-denied`; new utility class `.status-accent-{name}`
- `frontend/src/app/dashboard/page.tsx` — apply class to list items in KycPanel and TicketsPanel
- `frontend/src/app/ticket/page.tsx` — same for client ticket list

**Rollback**: Remove the CSS variables and utility class, remove `status-accent-*` classNames from the three files.

---

## #6 — Customer profile slide-in drawer

**Behavior**:
- Click any customer name (in KYC list, ticket list, chat room) → drawer slides in from the left
- Drawer shows: avatar/initials, name, contact info, KYC submission status + images, all tickets (clickable → jumps to that ticket + closes drawer), recent chat messages
- Clicking a ticket in the drawer switches dashboard to Tickets tab and opens that ticket
- Drawer closes on backdrop click or Escape

**Files touched**:
- `frontend/src/components/CustomerDrawer.tsx` — new slide-in drawer component
- `frontend/src/app/dashboard/page.tsx` — wire up click-to-open on all customer names
- `frontend/src/app/globals.css` — `.drawer`, `.drawer-backdrop`, slide animation

**Rollback**: Delete `CustomerDrawer.tsx`, remove the state + click handlers from dashboard.

---

## #8 — Fix ticket not loading new messages until reply

**Root cause**: `getOne` was only called when selecting a ticket or after replying. Between those events, no refresh happened, so incoming replies from the other side were invisible.

**Fix**: Add Socket.IO event for ticket updates. When `POST /api/tickets/:id/reply` is called, the backend emits `ticket:updated` with the ticket ID to a room named `ticket:{id}`. Both sides join the room when viewing a ticket and refetch on the event.

**Files touched**:
- `backend/src/sockets/chat.js` — add `ticket:join` / `ticket:updated` handling
- `backend/src/controllers/ticketController.js` — emit `ticket:updated` after reply
- `backend/src/server.js` — expose `io` to controllers (via app.locals)
- `frontend/src/app/ticket/page.tsx` — join ticket room, refetch on event
- `frontend/src/app/dashboard/page.tsx` — same for TicketsPanel

**Rollback**: Remove the emit from controller, remove the socket handlers, remove the `useEffect` subscriptions on frontend.

---

## #9 — Link to main website

Placeholder URL: `https://rocobroker.com` (replace in `frontend/src/lib/config.ts`).

**Placement**:
- Prominent button in the landing header labeled "سایت اصلی ←"
- Also as a card in the "contact" section of the landing

**Files touched**:
- `frontend/src/lib/config.ts` — new: `export const MAIN_SITE_URL = 'https://rocobroker.com';`
- `frontend/src/components/Header.tsx` — new "سایت اصلی" button
- `frontend/src/app/page.tsx` — contact section gets a fourth card

**Rollback**: Delete `config.ts`, remove the button and card.

**To change the URL**: edit `MAIN_SITE_URL` in `frontend/src/lib/config.ts` — one line.

---

## #10 — Chat status bar in support panel

**Behavior**: Each chat room in the ChatPanel sidebar shows a status chip:
- **فعال** (green) — messages exchanged in the last 5 minutes
- **در انتظار** (amber) — client messaged and support hasn't replied
- **پایان یافته** (gray) — no activity for 1+ hour

Status is computed on the frontend from message timestamps + sender role — no schema change.

**Files touched**:
- `frontend/src/app/dashboard/page.tsx` — `computeChatStatus(room)` helper in ChatPanel

**Rollback**: Remove the helper and the chip element.

---

## #11 — Scroll-down arrow on landing hero

**Behavior**: Small animated down-arrow below the hero text. Gentle bounce. Fades out as the user scrolls past it. Clicking it smooth-scrolls to the next section.

**Files touched**:
- `frontend/src/app/page.tsx` — add `<ScrollHint />` component
- `frontend/src/app/globals.css` — `.scroll-hint` with bounce keyframes

**Rollback**: Remove `<ScrollHint />` from landing, delete the CSS block.

---

## #12 — Minimal animations

**Added**:
- Scroll-triggered fade-up on sections (via IntersectionObserver)
- Button hover lift (already partially in place — reinforced)
- Chat bubble slide-in from side on arrival
- Drawer slide + backdrop fade
- Scroll hint bounce

Deliberately NOT added: parallax, scroll-jacking, page transitions, page-load splash, stagger delays longer than 200ms.

**Files touched**:
- `frontend/src/lib/useFadeIn.ts` — new hook wrapping IntersectionObserver
- `frontend/src/app/globals.css` — `.bubble-in`, `@keyframes slideInRtl`
- Various pages — add `useFadeIn()` to section wrappers

**Rollback**: Delete the hook, remove usages, remove the CSS keyframes.

---

## Setting a support avatar (quick reference)

```bash
cd backend
node src/seed-support.js support@roco.local support123 support https://i.pravatar.cc/150?u=support1
```

The 4th arg is the avatar URL. Omit it and the user gets initials-in-a-circle.

---

## Untouched

Items I chose NOT to do in this batch:
- Avatar upload UI (deferred, see #2)
- Real categories for tickets (as opposed to statuses) — your list said "categories" but the existing field is status, and I confirmed with you that you meant status colors

---

## Batch 2 — Items #13–#22

## #13 (item 1) — Farsi validation for all inputs

**Validations added:**
- Iranian mobile: `09xxxxxxxxx` (11 digits)
- National ID: 10 digits with checksum verification
- Persian/Arabic name: min 2 chars from Farsi/Arabic/Latin range
- Email: standard format
- Password: min 8 characters + confirm match
- Flow-specific: account number (existing), country/address/birthdate (new)

**Files touched:**
- `frontend/src/lib/validate.ts` — new
- `frontend/src/app/kyc-existing/page.tsx` — uses `validateKycFields('existing')`
- `frontend/src/app/kyc-new/page.tsx` — uses `validateKycFields('new')`
- `frontend/src/app/client-login/page.tsx` — uses `isValidEmail()`

## #14 (item 2) — KYC fork in hero section

Moved the two KYC cards (existing/new) directly into the hero section in a side-by-side layout. Users see the registration options immediately on page load.

**Files:** `frontend/src/app/page.tsx`

## #15 (item 3) — Client login in header, support login removed

- Header now shows "ورود به حساب" button for logged-out users → links to `/client-login`
- Support login accessible only via direct URL `/login`
- No support login button visible to regular users

**Files:** `frontend/src/app/page.tsx`, `frontend/src/components/Header.tsx`

## #16 (item 4) — Notification dropdown in navbar

- Bell icon with unread count badge in header
- Dropdown shows recent events (polls every 30s)
- **Clients see:** KYC approval/rejection, ticket replies from support
- **Support sees:** pending KYC count, open ticket count
- Closes on click outside

**Files:**
- `frontend/src/components/NotificationBell.tsx` — new
- `frontend/src/components/Header.tsx` — includes bell when logged in

## #17 (item 5) — Re-do KYC after rejection

- Landing page shows rejection reason + "ارسال مجدد احراز هویت" button when `kycStatus === 'rejected'`
- New backend endpoint `POST /api/kyc/resubmit` allows re-submission
- Only users with `kycStatus: 'rejected'` can use it

**Files:**
- `frontend/src/app/page.tsx` — rejection card with reason + re-do link
- `backend/src/controllers/kycController.js` — `exports.resubmit`
- `backend/src/routes/kyc.js` — new route

## #18 (item 6) — Shift+Enter in chat

- Enter alone sends the message
- Shift+Enter inserts a newline
- Input changed from `<input>` to `<textarea>` with auto-height
- Applied to both client chat and dashboard chat panel

**Files:** `frontend/src/app/chat/page.tsx`, `frontend/src/app/dashboard/page.tsx`

## #19 (item 7) — Icons for contact sections

Replaced plain text labels (PHONE, EMAIL, TELEGRAM) with inline SVG icons in the accent color. Applied to both public and client views.

**Files:** `frontend/src/app/page.tsx` — PhoneIcon, EmailIcon, TelegramIcon components

## #20 (item 8) — File upload for tickets

- Clients can attach files (images, PDF, DOCX) when creating tickets or replying
- `multer` upload middleware expanded to accept PDF + DOCX (was images only)
- Attachments displayed as "📎 مشاهده پیوست" links in ticket threads
- 10 MB max file size
- Backend stores in `/uploads/` same as KYC images

**Files:**
- `backend/src/middleware/upload.js` — expanded mimetype filter
- `backend/src/models/index.js` — `attachment` column on Ticket + TicketReply
- `backend/src/controllers/ticketController.js` — handles `req.files.attachment`
- `backend/src/routes/tickets.js` — `ticketUpload` middleware on create + reply
- `frontend/src/app/ticket/page.tsx` — file picker on create form + reply bar

## #21 (item 9) — Ticket categories

**Categories:** general, technical, financial, social_trading (افتتاح حساب سوشال تریدینگ), kyc, other

- Dropdown on ticket creation form
- Category displayed as colored chip in ticket list + detail view
- Each category has a distinct muted accent color
- Backend: new `category` enum column on `tickets` table

**Files:**
- `backend/src/models/index.js` — `category` enum
- `frontend/src/app/ticket/page.tsx` — dropdown + category chips
- `frontend/src/app/dashboard/page.tsx` — category maps

## #22 (item 10) — Sort chat windows by most recent

Chat rooms in support panel are sorted by `lastAt DESC` (most recent message first). Already handled by the backend `ORDER BY created_at DESC` in the aggregation query + frontend `sort()`. Confirmed working.

**Files:** `backend/src/controllers/chatController.js` (already sorted), `frontend/src/app/dashboard/page.tsx` (confirmed)


---

## Batch 3 — Production hardening + UX

### Backend

- **#1 Rate limiting**: `express-rate-limit` on auth endpoints (5 login/15min, 3 register/hr, 100 api/min)
- **#2 Server-side validation**: `middleware/validate.js` mirrors frontend's Persian validation (mobile, national ID checksum, names, email)
- **#3 Helmet**: security headers (CSP, HSTS, X-Frame-Options)
- **#5 File validation**: `middleware/fileValidator.js` checks actual file content via magic bytes
- **#7 Structured logging**: pino with pretty-print in dev, JSON in prod; request logging with timing
- **#8 Health check**: `/api/health` runs `SELECT 1` against Postgres, returns 503 if DB is down
- **#9 Graceful shutdown**: SIGTERM/SIGINT handlers drain HTTP, close sockets, disconnect DB
- **#10 Password reset**: full flow — `POST /api/auth/forgot-password` (generates token, sends email or logs in dev), `POST /api/auth/reset-password` (validates token, updates password). Model: `password_resets` table with token + expiry + used flag
- **#12 Pagination**: KYC list + ticket list now support `?page=1&limit=50`, return `{ total, page, limit }`

### Frontend

- **#10 Password reset pages**: `/forgot-password` (enter email) + `/reset-password?token=xxx` (new password form). Dev mode shows the reset URL inline
- **#13 Session timeout**: `api.ts` intercepts 401 responses, clears token, redirects to `/client-login` with "جلسه شما منقضی شده" message via sessionStorage
- **#14 Loading spinner**: `<Loading />` component with CSS spinner
- **#15 Mobile responsive**: media queries for <640px (full-width drawer, smaller hero text, stacked forms, tighter header) and <768px (single-column grids)
- **Show password toggle**: `<PasswordInput />` component with eye icon, used on all password fields (KYC forms, client login, reset password)
- **Forgot password link**: added to client login page

### New files
- `backend/src/logger.js`
- `backend/src/lib/email.js`
- `backend/src/middleware/rateLimiter.js`
- `backend/src/middleware/validate.js`
- `backend/src/middleware/fileValidator.js`
- `backend/src/controllers/passwordResetController.js`
- `frontend/src/components/PasswordInput.tsx`
- `frontend/src/components/Loading.tsx`
- `frontend/src/app/forgot-password/page.tsx`
- `frontend/src/app/reset-password/page.tsx`
