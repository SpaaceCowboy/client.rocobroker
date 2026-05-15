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

## Internal tasks — shipped 2026-05-13

New «وظایف» tab in the support dashboard: collaborative,
client-scoped internal notes (title, category, editable body,
comments thread with per-comment authorship). Fully shared, no
assignee. Per-user unread badge on the tab — opening a task only
clears the indicator for the support who opened it. Admin-only
delete. Customer profile page also gained a «وظایف داخلی» section
with a quick-create button.

Tables: `tasks`, `task_comments`, `task_reads`. Migration:
`backend/migrations/202605131200-create-tasks.js`. Socket event:
`tasks:update`.

**Follow-up shipped 2026-05-13:** internal-note assignment. New
`assigned_to_id` column on `tasks` (migration
`202605131600-tasks-add-assigned-to.js`), settable at create or
afterward from the detail view. Plus a new in-app `AssignmentPopup`
(custom toast, not the browser Notification API) that fires for the
assignee on task / ticket-transfer / chat-transfer via a new
`assignment:notify` socket event. Persists a bell entry too.

**Follow-up shipped 2026-05-14:** internal-note "done" popup. New
`assigned_by_id` column on `tasks` (migration
`202605141200-tasks-add-assigned-by.js`), stamped whenever an
assignment is set. When the note status flips `open → closed`, the
prior assigner receives an `assignment_task_done` popup (reuses the
existing `AssignmentPopup` — only a new icon `✅` was added). Suppressed
when the assigner is the closer.

**Hardening shipped 2026-05-14:** five follow-ups on the same system —
(1) `tasks:update` socket emit scoped to a new `staff` room instead of
broadcasting to every connected client; (2) dropped the unused `refId`
column (migration `202605141300-tasks-drop-ref-id.js`); (3) `closed_at`
column + conditional update make the "done" popup race-safe and
re-open-resistant (migration `202605141400-tasks-add-closed-at.js`);
(4) body revision history table `task_body_revisions` (migration
`202605141500-create-task-body-revisions.js`) with a
«تاریخچهٔ ویرایش» toggle in the detail view.

Out of scope for v1 (revisit later): editing/deleting individual
comments, attachments, @mentions, integration into the global
notifications bell.

## Active — Codebase audit findings (2026-05-14, not started)

Found during a backend + frontend audit after shipping the internal-note
hardening. Verified each finding against the source — agent over-reports
have been filtered out. Ordered by severity.

| # | Sev | Item | Status |
| -- | -- | ---- | ------ |
| SEC1 | 🔴 CRITICAL | **KYC stores plaintext password in `data` JSONB.** `kycController.js:47` and `:75` do `data: req.body` — `req.body.password` (used for `passwordHash`) ends up in `kyc.data.password` in cleartext. Fix: strip `password`/`passwordConfirm` before `Kyc.create`. Also one-time DB scrub: `UPDATE kyc SET data = data - 'password' - 'passwordConfirm' WHERE data ? 'password';` | CODE DONE 2026-05-14 — **prod scrub still required** |
| SEC2 | 🔴 CRITICAL | **`POST /api/chat/rooms/:id/close` has no role gate.** `routes/chat.js:11` is `auth` only — every other chat mutation uses `requireRole('support','admin')`. Any logged-in client can close any active chat. Fix: add `requireRole('support','admin')`. | NOT DONE |
| SEC3 | 🟠 HIGH | **KYC review has no concurrency guard.** `kycController.js:122-128` does `findByPk` + `kyc.update(...)` — two admins can approve+reject the same row simultaneously; both write audit, both notify the client. Fix: conditional `Kyc.update({...}, { where: { id, status: 'pending' } })`; 409 if affected=0. | NOT DONE |
| SEC4 | 🟠 HIGH | **Socket.IO CORS falls back to `*`.** `server.js:63` — if `CLIENT_ORIGIN` env is missing in prod, any origin can open authenticated websockets. Fix: throw at boot when `NODE_ENV=production` and `CLIENT_ORIGIN` is missing. | NOT DONE |
| SEC5 | 🟠 HIGH | **KYC submit/resubmit isn't audited.** `kycController.js` `submit` and `resubmit` skip `audit({...})`; only `review` audits. No trail for "who submitted what when". Fix: add `await audit({ action: 'kyc.submitted', entity: 'kyc', entityId: kyc.id, actorId: req.user.id, ip: req.ip })` after each `Kyc.create`. | NOT DONE |
| SEC6 | 🟡 MEDIUM | **Frontend `.env` line 2 malformed.** `https://nodejs-rocobroker.runflare.run/` with no key — silently ignored. Dev-only file, but verify prod env actually sets `NEXT_PUBLIC_API_URL`. Pair with SEC8 below. | NOT DONE |
| SEC7 | 🟡 MEDIUM | **Notification `markRead` not atomic.** `notificationController.js` does `findOne` + `update`; double-click can race. Fix: `Notification.update({ readAt: new Date() }, { where: { id: req.params.id, userId: req.user.id, readAt: null } })`. Idempotent today, just unclean. | NOT DONE |
| SEC8 | 🟡 MEDIUM | **`api.ts` falls back to `http://localhost:4000` silently.** `frontend/src/lib/api.ts:1` — if prod build is missing `NEXT_PUBLIC_API_URL`, the frontend points at localhost and breaks invisibly. Fix: throw at module init unless the env var is set. | NOT DONE |
| SEC9 | 🟡 MEDIUM | **Any support can read any client's chat history.** `chatController.js:16-22` — the only check blocks clients from snooping each other; support+admin are unrestricted. **Probably intentional**, but flag for an explicit policy call. If tightening: limit support to `assignedToId === req.user.id OR status='pending'`. | DECISION NEEDED |
| SEC10 | 🟢 LOW | **`taskController.list` doesn't clamp `offset`.** `?offset=99999999` triggers a full-table scan. Not a real risk at current scale; fix when convenient: `offset: Math.max(0, Math.min(+offset || 0, 10000))`. | NOT DONE |
| SEC11 | 🟢 LOW | **`chatController.transfer` doesn't notify the previous assignee.** Minor courtesy gap. Fire `assignment_chat_taken` (or similar) to the prior `assignedToId`. | NOT DONE |
| SEC12 | 🟢 LOW | **`AssignmentPopup` replay fetches 20 unread of all types.** Filtering happens client-side. Fine today; add `?type=assignment_*` server-side filter when notifications table grows. | NOT DONE |

## Out of scope for the notifications rewrite (revisit later)

- Audio cues — `ChatPanel` and the dashboard each play their own ding
  today. The new bell adds its own ding via `lib/notify.ts`. Consider
  centralising once the new bell has settled in production.
- Auto-prune old read notifications (TTL or LRU). Not needed for MVP;
  revisit when the table grows.

## Academy / Blog — shipped 2026-05-15

A public, DB-backed content hub at `/academy` for financial education.
Authored by support/marketing from inside the existing dashboard (no
separate CMS). Persian/RTL, themed to match the rest of the site.

**Architecture:**
- Backend: `Post`, `Category`, `Tag`, `PostTag` Sequelize models. New
  controllers `postController`, `categoryController`, `tagController`.
  Public read routes + support/admin write routes. Image uploads reuse
  the existing Multer + storage pipeline.
- Frontend public: new `/academy` (listing + filters), `/academy/[slug]`
  (detail), `/academy/category/[slug]`, `/academy/tag/[slug]`,
  `/academy/glossary`, `/academy/glossary/[term]`. Renders via Next.js
  SSG + ISR (60s revalidate) for SEO.
- Frontend admin: new «آکادمی» tab in the support dashboard with list,
  editor (rich text — TipTap), draft/published toggle, featured-image
  upload, category/tag pickers, post-type selector, video URL field,
  glossary fields.
- Main nav: «آکادمی» link in the public header.

**Cross-cutting rules:**
- Every write audits via `audit({...})` with before/after.
- Slugs are Persian-safe (transliterate or allow Persian chars; decide
  in BL1).
- Drafts are 404 for the public, visible to author + admin in dashboard.
- Featured image required for "article" and "guide"; thumbnail required
  for "video".

| # | Item | Status |
| -- | ---- | ------ |
| BL0 | Foundation. Models (`Post`, `PostCategory`, `PostTag`, `PostTagLink`), migration `202605151200-create-academy.js`, public GET routes (`/api/posts/public`, `/api/posts/public/:slug`, `/api/post-categories/public`, `/api/post-tags/public`), support/admin CRUD routes. Post fields per spec; all writes audited; publishedAt auto-stamps on first publish. | DONE 2026-05-15 |
| BL1 | Slug strategy + Persian-safe slugify helper (`backend/src/lib/slugify.js`). Allows Persian slugs; normalizes Arabic ك/ي/ة, ZWNJ/diacritics, Persian/Arabic digits → ASCII. Auto-derive from title/name when omitted with `-N` suffix on collision; manual slugs normalized + 409 on collision. Wired into post/category/tag controllers. | DONE 2026-05-15 |
| BL2 | Public listing page `/academy` (server component, `revalidate: 60`). `lib/academy.ts` fetch helpers, `components/academy/{PostCard,Filters,Pagination}.tsx`. URL-driven filters (type + category) + 12-per-page pagination, all `<Link>`-based and SSR-friendly. Cards reused by BL4. | DONE 2026-05-15 |
| BL3 | Public detail page `/academy/[slug]` (server component, `revalidate: 60`). Sanitized body in Tailwind `prose`; type-specific layouts (video iframe via `resolveVideoEmbedUrl` above body; glossary "واژه" header); breadcrumb; tag chips → `/academy/tag/<slug>`; 3 related posts from same category. Per-post `generateMetadata` (title/description/OG/Twitter); JSON-LD lands in BL6. | DONE 2026-05-15 |
| BL4 | `/academy/category/[slug]` and `/academy/tag/[slug]` (server components, `revalidate: 60`). Reuse `PostCard` / `Filters` / `Pagination` from BL2. Per-page `generateMetadata`; type-filter row visible, category row hidden. 404 on unknown slug. Linked to from BL3 breadcrumb + tag chips. | DONE 2026-05-15 |
| BL5 | Glossary index `/academy/glossary` (server, `revalidate: 60`). Persian-alphabet jump bar + anchor-linked sections; first-letter normalization for Arabic ك/ي/ى/ة/أ/إ/آ; in-bucket sort via `Intl.Collator('fa')`; «سایر» bucket for non-Persian. v1 cap 500 entries. | DONE 2026-05-15 |
| BL6 | SEO depth: `metadataBase` (`SITE_URL` from `NEXT_PUBLIC_SITE_URL`), `alternates.canonical` on every academy page, JSON-LD `Article`/`DefinedTerm` + `BreadcrumbList` on post detail, JSON-LD `DefinedTermSet` on glossary index. New `lib/siteUrl.ts` + `components/academy/JsonLd.tsx`. | DONE 2026-05-15 |
| BL7 | `app/sitemap.ts` (sitemap.xml: `/`, `/academy`, `/academy/glossary`, all published posts, categories, tags; `revalidate: 60`). `app/robots.ts` (allow `/` and `/academy`; disallow `/dashboard`, `/account`, login/reset/kyc/ticket/chat/wallet). | DONE 2026-05-15 |
| BL8 | Dashboard «آکادمی» tab (`AcademyPanel.tsx` + `academy/{PostsList,PostEditor,CategoriesPanel,TagsPanel}.tsx`). Sub-tabs for posts/categories/tags. Posts list with search + status/type/category filters; editor uses BL9 RichTextEditor + BL10 featured-image upload, conditional fields per type, collapsible SEO panel, draft/publish split-save. Wired into `dashboard/page.tsx` + `Tab` type. | DONE 2026-05-15 |
| BL9 | TipTap 2 editor at `frontend/src/components/academy/RichTextEditor.tsx`. RTL by default, Persian toolbar. StarterKit + Underline + Link + Image + TextAlign + Placeholder + custom `IframeNode`. Image upload via toolbar + drag-drop → BL10 endpoint. Video embed prompts for URL, normalized via `videoEmbed.ts` (YouTube + Aparat). Added `@tailwindcss/typography`; base editor CSS in `globals.css`. | DONE 2026-05-15 |
| BL10 | Image upload primitive: `POST /api/posts/uploads/image` (support/admin). Image-only multer (`src/middleware/imageUpload.js`, PNG/JPEG/WebP, 8 MB), magic-byte sniff via existing `validateFileTypes`, S3 via `lib/storage` with local fallback. Returns `{ ok, url }`. Featured-image picker (BL8) and TipTap drag-drop (BL9) both call this. | DONE 2026-05-15 |
| BL11 | «آکادمی» link added to `SiteHeader` (between wallet widget and «راهنمای اتصال»), visible to all visitors on every viewport. HP1 will revisit placement when the navbar is reworked. | DONE 2026-05-15 |
| BL12 | XSS hardening via `backend/src/lib/sanitizeHtml.js` (sanitize-html 2.17.4). `sanitizeBody` allowlist for rich body (formatting + links + images + tables + iframes restricted to YouTube/Aparat); `sanitizePlain` strips all tags for title/excerpt/SEO/glossary fields. `javascript:`/`data:` URIs blocked; `target="_blank"` auto-gets `rel="noopener noreferrer"`. Wired into post create/update via `cleanPostInput`. | DONE 2026-05-15 |

**Recommended build order:** BL0 → BL1 → BL12 → BL10 → BL9 → BL8 (admin
side first so content can be created) → BL2 → BL3 → BL4 → BL5 → BL11 →
BL6 → BL7 (public side + SEO last so we have real posts to test with).

**Out of scope (explicitly dropped per user):** author profiles, comments,
newsletter signup, view counts, reading time. Also not in v1: scheduled
publishing, post revisions/history, multi-language, search-as-you-type
on public side (basic title search only in admin).

**Open decisions before BL0:**
1. **Editor**: TipTap (recommended — RTL-friendly, extensible,
   Tailwind-stylable) vs. a markdown editor (simpler, but worse UX for
   non-technical authors).
2. **Slug language** (BL1): Persian slugs vs. transliteration.
3. **Video embeds**: YouTube only, or also Aparat (Iranian video host,
   better for users behind sanctions)?

## Queued — Homepage UI refresh (added 2026-05-15, after Academy ships)

Two visual reworks to pick up once the academy/blog bundle is done.
Both are pure frontend; no backend changes expected.

| # | Item | Status |
| -- | ---- | ------ |
| HP1 | Rework navbar UI. Refresh the public header — layout, spacing, hover/active states, mobile menu. Will need to accommodate the new «آکادمی» link added in BL11, plus existing entries. Decide on sticky vs static, theme-toggle placement, and login/signup CTA prominence. | DONE 2026-05-15 |
| HP2 | Rework Contact-Us section on the homepage. Refresh the section's layout, copy hierarchy, and form / contact-method styling. Decide whether to keep an inline form or route to a dedicated `/contact` page. | DONE 2026-05-15 |

## Future plan (not in scope this round)

- Client dashboard "my providers" section (manage / view enrollments).
- Per-provider deposit/withdraw routing — currently a single
  `source=social_trading` ticket isn't tied to a specific provider, and
  the deposit/withdraw sections on `/social-trading` use aggregate
  "any-active" semantics as an interim.
- *(Legacy `provider` ENUM cleanup folded into AM1 above.)*

## Queued — Support dashboard UI cleanup (added 2026-05-15, after HP2)

Pure frontend; no backend changes expected. Goal is a faster
scan for support reps: fewer competing stripes at the top, less
horizontal pressure on the tab row, more vertical room for the
panel content. Touches `dashboard/page.tsx` and the components
under `frontend/src/components/dashboard/`.

| # | Item | Status |
| -- | ---- | ------ |
| SD1 | Move the 10 top-level tabs into a left sidebar. Group as: *Work queue* (KYC, tickets, chat), *People* (clients, internal notes), *Catalog* (providers, social trading, academy), *System* (changelog, audit-admin). Icon + label; active state highlighted clearly. Collapse to icons on narrow viewports. | DONE 2026-05-15 |
| SD2 | Trim the stats row. Drop the info-only «کاربران امروز» + «کل کاربران» cards (move them onto the Clients panel itself). Move the 3 actionable counts (KYC pending, open tickets, pending chats) into the sidebar nav items as numeric badges. The top stat stripe goes away entirely. | DONE 2026-05-15 |
| SD3 | Badges on every queue tab. KYC pending, open tickets, pending chats — same badge style as today's `internal_notes`. Counts come from `stats` (already loaded). After SD2 these live on the sidebar items. | DONE 2026-05-15 |
| SD4 | Global command palette (`⌘K` / `Ctrl+K`). Searches clients, tickets, providers, posts by name/id/email/phone; navigates to the matching panel and opens the entity. Also: digit shortcuts (1-9) to switch tabs. Replaces the per-panel search boxes long-term. | DONE 2026-05-15 — providers omitted (no search endpoint) |
| SD5 | Widen the work area on big screens. `max-w-6xl` (1152px) wastes a third of a 1920px display. Lift the cap so the page itself fills the viewport with sane padding; each panel sets its own max-width (tables: full, forms: `max-w-3xl`). | DONE 2026-05-15 |
| SD6 | Reuse the public `SiteHeader` pattern in the dashboard. Today the dashboard has a bespoke chrome (`Brand + Bell + Mute + Theme + StaffMenu`) that duplicates the avatar-dropdown work from HP1. Either reuse `SiteHeader` directly or make a thin `DashboardHeader` that shares the same dropdown component. | DONE 2026-05-15 |
| SD7 | Keyboard shortcuts on list rows. `j/k` to move selection, `Enter` to open, `Esc` to close drawers. Small `?` overlay that shows the cheat sheet. Implement once on a shared list-row component, opt-in per panel. | NOT STARTED |
| SD8 | Density toggle (comfortable / compact). Single toggle in user settings, persisted in `localStorage`, applied to all list rows. Cheap once panels share a base row component. | NOT STARTED |

**Recommended build order:**
SD1 → SD2 → SD3 (Tier 1; lands almost entirely in `dashboard/page.tsx` + a new sidebar component).
SD4 → SD6 (Tier 2; new component + header refactor).
SD5 → SD7 → SD8 (Tier 3; polish, depend on shared row component).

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
