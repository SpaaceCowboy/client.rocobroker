---
target: /dashboard and all its content (re-run after DC1-DC6)
total_score: 24
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:/home/spacecowboy/client.rocobroker/frontend/src/app/dashboard"
timestamp: 2026-10-19T13-55-52Z
slug: frontend-src-app-dashboard
---
Method: dual-agent (design-review sub-agent · detector sub-agent). Source-level only; no browser tool was exposed, so no live rendering or overlays. Re-run after DC1–DC6.

## Design Health Score: 24/40 (Acceptable). All 10 heuristics applied (Operate surface). Previous run: 21/40.

| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Failures no longer read as empty; per-panel sockets mean the offline banner reflects only the shared one; reconnect never rejoins the chat room |
| 2 | Match System / Real World | 3 | Good Persian domain language; drawer shows raw status/gender; Providers still English |
| 3 | User Control and Freedom | 2 | KYC approve one click, no undo; social approve/reject unconfirmed; accepting a chat clears the open room |
| 4 | Consistency and Standards | 2 | Three confirm patterns incl. ~12 native alert/confirm calls |
| 5 | Error Prevention | 2 | Balance edits excellent; wallet address/status edits skip confirmation; Providers coerces empty to 0 |
| 6 | Recognition Rather Than Recall | 3 | Printed shortcut digits, aria-pressed filters; list selection visual only |
| 7 | Flexibility and Efficiency | 2 | Palette + 1-9 work; no list keyboard nav, next-item flow or bulk actions |
| 8 | Aesthetic and Minimalist Design | 3 | Restrained; drawer duplicates 8 profile sections; 13-section profile scroll |
| 9 | Error Recovery | 2 | PanelError retry solid; profile/drawer swallow errors; task saves have no catch |
| 10 | Help and Documentation | 2 | No explanation of queue semantics |

## Design Specificity Verdict
About 60% authored for the desk (was ~35%): audit diffs, money confirm, rejection-reason chips, Persian-layout shortcuts. Generic: five-tile overview, repeated list/detail panels, 13-section profile. Providers is an English template. Detector: 0 findings (was 2); static patterns only.

## Priority Issues
- [P1] Staff wallet-address change unprotected: no confirm, no reason, customer not notified; same gap for social status edits. Command: harden.
- [P1] Profile and drawer turn failures into false emptiness; tickets fetched unfiltered with limit 50 then filtered client-side (older tickets vanish). Command: harden.
- [P1] Queue mechanics: acceptChat clears the open room via filter effect; deep-links land on empty pane; taskId links have no consumer. Command: harden.
- [P2] Overview counts/order misleading: badge vs list mismatch, KYC newest-first capped at 50 with no pagination, no wait times; DC5 regression double-counted guests (reverted). Command: clarify, layout.
- [P2] Inconsistent confirmation on irreversible/client-visible actions; Providers coercion and hard-coded Verified badge. Command: polish, harden.

## Persona Red Flags
Alex: no list keyboard nav or next-item; Enter sends instantly; KYC decision needs mouse; palette cannot run actions. Sam: list selection lacks aria-pressed/current; palette lacks listbox semantics; StaffMenu role=menu misuse; enum alt text on KYC thumbnails; colour-only unread dots; 5s error toasts. Night-shift rep: playDing on every update; notifications for guest chat only; no signal after reconnect; no wait times.

## Minor Observations
Balance renders two ways (drawer toFixed vs profile 8-decimal); bare HH:MM in audit rows; only Vazirmatn loaded; btn-sm is 44px; credentials modal lacks bdi; offline banner uses purple; staff chat disabled but shipped.

## Questions
1. Is the overview queue health? Then where are age and oldest-waiting? 2. Why both a drawer and a profile page with the same sections? 3. What stops a silent staff redirect of a withdrawal address, and where does the customer find out?
