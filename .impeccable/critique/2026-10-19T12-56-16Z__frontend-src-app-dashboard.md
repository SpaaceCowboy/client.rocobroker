---
target: /dashboard and all its content
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 4
target_identity: "file:/home/spacecowboy/client.rocobroker/frontend/src/app/dashboard"
timestamp: 2026-10-19T12-56-16Z
slug: frontend-src-app-dashboard
---
Method: dual-agent (design-review sub-agent · detector sub-agent). Source-level only; no browser tool was exposed, so no live rendering or overlays.

## Design Health Score: 21/40 (Acceptable). All 10 heuristics applied (Operate surface).

| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 2 | Failures swallowed by empty catches; Overview says "queues empty" on a failed stats fetch |
| 2 | Match System / Real World | 3 | Good Persian domain copy; English leaks in audit chips, ticket status enum |
| 3 | User Control and Freedom | 2 | KYC approve/reject have no confirm/undo; workbench back link drops the tab |
| 4 | Consistency and Standards | 2 | Reject reason optional in queue, required in workbench; mixed digit glyphs; lime overloaded |
| 5 | Error Prevention | 1 | `Number(x) \|\| 0` on balances; Enter sends immediately |
| 6 | Recognition Rather Than Recall | 3 | Labelled grouped sidebar with badges; shortcut digits not shown |
| 7 | Flexibility and Efficiency | 2 | Ctrl+K and 1-9 fail on a Persian layout; no canned replies |
| 8 | Aesthetic and Minimalist Design | 3 | Calm, but heavy controls; 12 filter chips on Tickets |
| 9 | Error Recovery | 1 | alert(e.message); no inline error states; unhandled rejections |
| 10 | Help and Documentation | 2 | Only the palette footer hints shortcuts; bare empty states |

## Design Specificity Verdict
Authored skin on a category-interchangeable skeleton (~65% of structure would survive a swap to any SaaS admin template). Missing for a brokerage desk: SLA/wait-time signal, tabular money, ID-document viewer with declared-data comparison, risk/exposure context. Detector: 2 side-tab findings (StaffChatPanel.tsx:258, :268), low-severity quote bars; detector found nothing in the 1525-line workbench.

## Priority Issues
- [P0] Money editors can silently save a zero balance (workbench :1256 strips Persian digits, :1186 `Number('') || 0`, :1509-1514 same for social). Fix: toAscii, reject NaN, require reason, diff-confirm, no float formatting. Command: harden.
- [P1] KYC review surface under-built (112px thumbnails, no zoom/compare, optional reject reason, adjacent equal buttons, no toast/auto-advance, nested button in list-item). Command: layout, harden.
- [P1] Silent failures and false reassurance (empty catches across panels, Overview "empty" on failed fetch, ChatPanel skeleton flash per socket message). Command: harden, clarify.
- [P1] Keyboard shortcuts break on Persian layout (page.tsx:180 e.key==='k'; CommandPalette.tsx:220 ASCII digits; key order differs from sidebar). Command: adapt.
- [P1] Audit log blind where money/credentials move (filters only kyc/ticket/chat; raw action keys; details sliced to 40 chars). Command: clarify.

## Persona Red Flags
Alex: shortcuts dead on Persian layout; palette lacks KYC/chat/task search; no canned replies; back link loses tab. Sam: chips lack aria-pressed; workbench modals lack role=dialog/focus trap/Esc; palette lacks listbox semantics; colour-only 8px unread dot; skeletons aria-hidden. Night-shift rep: no oldest-wait signal; duplicate sockets; no badge for pending social-trading approvals; workbench has no bell/sidebar/palette.

## Minor Observations
Mixed digit glyphs (pagination Latin, en-US balance, Arabic-Indic timestamps); physical border-right vs left inset shadow; uppercase tracking on Persian labels; duplicate key="chat" in OverviewPanel; destructive confirms use btn-primary; ~10 window.confirm/alert.

## Questions
1. Can a rep tell a true "0" from a failed fetch? 2. Should KYC approve be a deliberate act (checklist / second reviewer)? 3. What is the drawer's job once the workbench exists?
