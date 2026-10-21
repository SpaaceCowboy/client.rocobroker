---
target: nav in all sections and form
total_score: 23
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:/home/spacecowboy/client.rocobroker/frontend/src/components/Header.tsx"
target_fingerprint: "sha256:f093fb340683729516b34e2eca4ab199410f1a0f912ab8536c49303da7604235"
target_path: /home/spacecowboy/client.rocobroker/frontend/src/components/Header.tsx
timestamp: 2026-10-20T10-21-52Z
slug: frontend-src-components-header-tsx
closed: true
---
Method: dual-agent (A: ad1a33a8eb0c2305a · B: a72fbf980dcd39f63)

Target: the shared header nav (Header.tsx, NotificationBell, WalletWidget, account menu, mobile drawer) across all client sections, plus the form pages' navigation (Form.tsx, BackButton, /kyc). Mode: Operate. Same file slug as earlier Header work; staff dashboard sidebar not reviewed.

## Design Health Score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | Wallet pill shows 0.00 USDT for unverified users and on failed fetch; KYC sticky progress bar hidden behind the header |
| 2 | Match system / real world | 3 | Natural copy; «حساب» overloaded four ways; Latin vs Persian digits |
| 3 | User control and freedom | 2 | BackButton always goes to /; forgot-password uses router.back(); wallet links open new tabs |
| 4 | Consistency and standards | 2 | Mixed icon systems; double active triggers on /account/wallet and /account/social-trading; theme toggle moves between header and account menu |
| 5 | Error prevention | 2 | Two groups open only a note for unverified users; state-blind CTA |
| 6 | Recognition rather than recall | 2 | Text-only nav and 21-item drawer without icons; density icon looks like the hamburger |
| 7 | Flexibility and efficiency | 2 | Balance hidden below 1440px |
| 8 | Aesthetic and minimalist design | 3 | Restrained; ~400px dead space in the brand cell; duplicated destinations |
| 9 | Error recovery | 2 | Bell and wallet failures swallowed; failed session swaps in the public nav |
| 10 | Help and documentation | 3 | Guide, chat, support one click away; no help on auth/KYC |
| **Total** | | **23/40** | Acceptable |

## Design Specificity Verdict
About 60% authored (segmented header rail, inset lime underline, flush lime sign-up slab), 40% template (soft dropdown cards, text-only nav, no Roco-specific wayfinding). Detector: [] on 7 files (cannot see the behavioural issues below).

## Priority Issues
- [P1] Wallet pill: 0.00 USDT for unverified/failed fetch, hidden below 1440px, no accessible name, no Escape, new-tab links, literal ← glyph. Command: harden, clarify.
- [P1] Notification bell: rows are div onClick (no keyboard), 28px/16px panel buttons, load error shows empty list, badge unannounced and floats ~5px above the icon. Command: harden.
- [P2] Form pages wear the full app header (lime «ایجاد حساب» on the login page, 7-8 tab stops before the form); KYC sticky bar z-30 under z-35 header (hidden after scroll); BackButton 62x20, wrong RTL chevron, router.back() leaves the app. Command: distill, adapt.
- [P2] Gating and active-state logic: two dead-end groups for unverified users; state-blind CTA (pending told to complete; /account/kyc vs /kyc); double active triggers; account tab row duplicates the account menu; naming drift. Command: clarify, layout.
- [P2] Text-only nav, mixed icon system (lucide / inline SVG / glyphs, stroke 1.8 vs 2), optical off-centres (avatar initial 1.5px low, pill text 2.6px high, badge digit 1.9px high, badge off the bell), account trigger name fuses initial and name, drawer opens opposite the trigger. Command: adapt, polish.

## Icon centering
All icon-only buttons already centred (0px, ink within 0.5px). Off: avatar initial, wallet pill text, bell badge digit and badge position, mixed 44px/58px cells.

## Persona Red Flags
- Jordan: two groups open only a paragraph; USDT 0.00; «ایجاد حساب» on the login page.
- Sam: notification rows unfocusable; pill named by amount only; BackButton 20px; drawer focus starts on the logo.
- Casey: balance unreachable at <=1439px; hamburger in the hardest RTL corner; logout ~1200px down the drawer.
- Riley: failed wallet fetch renders 0.00; session error swaps in the public nav; direct load of forgot-password leaves the app.

## Minor Observations
~400px dead space in the brand cell; #contact lacks scroll-margin-top (39px under the header on mobile); logout 16px vs 13px; density toggle in the client menu; no external-link cue on «سایت اصلی»; three /me calls; /ticket key warning (page code). Dev server returned 500 on four hard loads (likely stale dev state; prod build prerenders them).

## Questions
Could the client header be brand, balance, bell, account? Should the balance pill be the wallet? What belongs in an auth-only shell?
