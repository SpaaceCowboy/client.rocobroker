# Pending work — support dashboard & related

Continuation tracker for the prioritised improvement list discussed across
sessions. Items below were proposed by Claude (see prior session transcript).
Some were claimed done in the rush to ship the social-trading feature; the
user has flagged that 1, 3 and 5 may not actually be working as intended.
**Treat the "Status" column as unverified until next session re-checks.**

## Next-session instruction (note to self)

Before recommending anything, re-verify each item below against the **actual
runtime UI**, not just the code. The static-code review I did at the end of
session 2026-04-28 disagreed with what the user is seeing, which means
either:

- the wiring looks complete but a runtime path is broken (upload, render,
  filter clash), or
- the user's definition of "done" is broader than mine (e.g. category
  badge missing from the ticket detail header, not just the list row), or
- a regression slipped in after the feature was wired.

Walk through each item by:

1. Reading the relevant files end-to-end (don't grep-and-trust).
2. Where possible, exercising the flow in the dev server: open a deposit
   ticket as support, attach a file, send, then re-open as the client.
3. For category filter: actually click each chip including
   `social_trading`, `deposit`, `withdraw` and confirm the list narrows.

Then report findings *before* offering to fix.

## The full list (original priorities)

### Real bugs to fix first

| # | Item | Status (unverified) | Evidence to re-check |
| - | ---- | ------------------- | -------------------- |
| 1 | Deposit/withdraw missing from `categoryFa` in support dashboard — deposit/withdraw tickets render the raw English key. | **DISPUTED** — code has them (`frontend/src/components/dashboard/labels.ts:17-26`, `frontend/src/app/ticket/page.tsx:19-23`) but user reports it's not done. Possibly the ticket detail header on the support side still has no category chip — the list row eyebrow has it (`TicketsPanel.tsx:153`) but the detail view doesn't. | `TicketsPanel.tsx:166-184` (detail header), `labels.ts`, ticket detail UI on support side |
| 2 | Single-line `<input>` for ticket reply — no Shift+Enter, no multi-line. | Claimed done | `TicketsPanel.tsx:200-208` (textarea + onKeyDown) |
| 3 | Support reply has no attachment support — clients can attach, support can't. | **DISPUTED** — file picker + FormData wired (`TicketsPanel.tsx:111-115, 209-212`), route already had multer (`routes/tickets.js:11`), controller persists (`ticketController.js:138`), `ThreadMsg` renders. User reports it's not done — possibly a runtime upload failure, or the client view doesn't actually show support's attachment, or the dev server hasn't been restarted. | End-to-end attach-and-reply test |
| 4 | No pagination on tickets/chats. | **HALF DONE** — tickets pagination ✅ (`TicketsPanel.tsx:11,26,45-46,157-163`); **chats pagination not done** (`ChatPanel.tsx:36` still calls `GET /api/chat/rooms?filter=...` with no page/limit and no UI controls). Backend chat endpoint may also need pagination support — not verified. | `ChatPanel.tsx`, backend chat controller |
| 5 | No category filter on ticket list. | **DISPUTED** — chips render (`TicketsPanel.tsx:136-141`), frontend sends `?category=` (`:44`), backend filters (`ticketController.js:67`). User reports it's not done. Could be a clash with the `assigned=closed` branch, or chips don't actually narrow the list at runtime. | Run the filter end-to-end |

### Gaps that bite at scale

| # | Item | Status |
| - | ---- | ------ |
| 6 | No search on tickets/chats (by subject or client name). | **NOT DONE** — neither `TicketsPanel.tsx` nor `ChatPanel.tsx` has any search input. |
| 7 | No unread / new-activity indicator on rows — real-time updates fire but nothing highlights which row got a new client reply. | Claimed done for tickets (`TicketsPanel.tsx:35,71-78,150` — `unreadTickets` Set with a dot). Not verified for chats. |

### Structural debt

| # | Item | Status |
| - | ---- | ------ |
| 8 | `dashboard/page.tsx` was 669 lines, five panels in one file — split into `components/dashboard/`. | Claimed done. `frontend/src/components/dashboard/` exists with `KycPanel`, `TicketsPanel`, `ChatPanel`, `ClientsPanel`, `AuditPanel`, `StatCard`, `ClientName`, `ThreadMsg`, `labels.ts`, `types.ts`. Page is now ~100 lines (`frontend/src/app/dashboard/page.tsx`). |
| 9 | No internal/private notes on tickets — when a ticket is transferred or escalated, support has nowhere to leave context. Needs `internal: boolean` on `TicketReply` plus a toggle in the reply UI. | Claimed done. Column added (`backend/src/models/index.js`), controller filters for clients (`backend/src/controllers/ticketController.js`), checkbox in UI (`TicketsPanel.tsx:215-218`), dashed-border styling in `ThreadMsg.tsx`. |

### Lower priority (skip-for-now items the user previously deferred)

| # | Item | Status |
| -- | ---- | ------ |
| 10 | Admin user management UI (delete support account, change email, reset password). Currently doable only via SQL or one-off Node scripts. | NOT DONE |
| 11 | Audit log filters by actor and by date range. | NOT DONE — `AuditPanel.tsx` shows the log but has no filter UI. |

## Recommended order of work next session

1. **Re-verify 1 / 3 / 5 against the actual UI** before doing anything else.
   The user explicitly disputed these and a static read can't resolve it.
2. If 1's gap is the missing category chip on the ticket *detail* header,
   add it (mirror `frontend/src/app/ticket/page.tsx:196-201` styling).
3. If 3's gap is runtime, capture the failure mode (network tab, server
   log) before patching.
4. Finish 4 — chat pagination — only after 1/3/5 are settled.
5. Then 6 (search) for both panels.
6. 10 and 11 last.

## Source-of-truth references

- Prior-session transcript with the original suggestion list:
  `/home/SpaceCowboy/.claude/projects/-home-SpaceCowboy-roco-landing-roco-kyc/32ba0d71-c941-4f08-8dce-a8abe0faea26.jsonl`
  (search for "Real bugs to fix first").
- This-session transcript:
  `/home/SpaceCowboy/.claude/projects/-home-SpaceCowboy-roco-landing-roco-kyc/180ada06-84d6-46a5-9929-6c207b0e33af.jsonl`.
- Spec for the feature that drove most of these gaps: `socialtrading.md`.
- Running changelog: `CHANGELOG.md`.
