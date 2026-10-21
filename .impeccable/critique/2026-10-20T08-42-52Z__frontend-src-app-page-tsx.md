---
target: homepage after client login
total_score: 22
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
target_identity: "file:/home/spacecowboy/client.rocobroker/frontend/src/app/page.tsx"
target_fingerprint: "sha256:20bfa0ecd24704a34280f143dbf2c0b37004c5ff835c310d9bbb6e00cfdde08a"
target_path: /home/spacecowboy/client.rocobroker/frontend/src/app/page.tsx
timestamp: 2026-10-20T08-42-52Z
slug: frontend-src-app-page-tsx
closed: true
---
Method: dual-agent (A: a6812f96c7c3b895d · B: ab2966ee4ee92848a)

Surface: signed-in client home (`ClientHome` in frontend/src/app/page.tsx, plus ContactSection and the header). Mode: Operate. Same source file as the public-homepage snapshot, so the trend for this slug mixes two surfaces.

## Design Health Score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | KYC state is a 12px chip ~1000px from the H1 at 1440; pending has no card; overview failures leave no marker |
| 2 | Match system / real world | 2 | «راهنمای اتصال اضطراری» is alarmist for a proxy guide and uses a Bell icon; account link reuses the KYC ShieldCheck |
| 3 | User control and freedom | 3 | All links, nothing destructive; banner cannot be dismissed |
| 4 | Consistency and standards | 2 | /connection-guide appears three times; chat/support in three places; bottom cards visibly broken |
| 5 | Error prevention | 2 | Rejection reason is one free-text line; unknown status and empty name unguarded |
| 6 | Recognition rather than recall | 3 | Labelled, persistent nav; icons mismatch labels |
| 7 | Flexibility and efficiency | 2 | Pending/approved have no primary action; same order for every state |
| 8 | Aesthetic and minimalist design | 2 | ~11 link targets in 3 groups; banner outweighs the page's own status |
| 9 | Error recovery | 1 | Ticket, notification and rejection-reason fetches swallow errors, no retry |
| 10 | Help and documentation | 3 | Guide and four contact channels are prominent |
| **Total** | | **22/40** | Acceptable |

## Design Specificity Verdict
Partly authored, mostly interchangeable: lime display-i name, wordmark and token discipline are Roco's; structure is a stock welcome page. The KYC journey and national-network access are the product's real situation and get a chip and a static link. Detector: [] on page.tsx, ContactSection.tsx, Header.tsx (it cannot see the runtime layout bug below).

## Priority Issues
- [P1] Bottom cards `className="list-item flex"` (page.tsx:354,358): Tailwind `list-item` overrides flex, measured display:list-item; stacked blocks and stray bullets at all widths. Fix: dedicated class. Command: polish.
- [P1] KYC state is not the page's focus; banner leads (112/127px), chip far from H1, pending and approved have no designed state or primary action. Fix: one status region under the H1 per state, banner demoted. Command: layout, clarify.
- [P1] Silent failures and unguarded data: tickets/notifications/kyc catches swallow errors; false «دلیل رد مشخص نشده است» on fetch failure; shared Promise.all hides the notification chip behind tickets; empty firstName gives a dangling comma; unknown kycStatus gives an empty chip; unbroken long name overflows at 390. Command: harden.
- [P2] Duplicated routes and density: /connection-guide x3, contact in header + cards + block, ~11 targets. Command: distill.
- [P2] Craft-floor bans and a11y hygiene: four eyebrows, literal ← glyphs (Header.tsx:122 not aria-hidden), H1→H3 jump, 15-19 undecorated SVGs, footer inside main. Command: polish.

## Persona Red Flags
- Jordan: pending state shows nothing about what happens next; «اضطراری» reads as a problem.
- Casey: 127px banner before own status; 2000-2400px page; non-link notification chip; description text changes after load; intermittent CLS ~0.35 (cause not found); failures invisible.
- Sam: focus order and rings good; unlabelled SVGs, ← glyph in header link, heading jump, 12px text.

## Minor Observations
USDT 0.00 shown pre-KYC; not_submitted chip neutral grey; duplicate role=alert on 401/502; banner radius 8px vs cards 12px; icon tiles 44 vs 40px.

## Questions
Would the page change if built around the verification timeline? A live reachability signal instead of a static guide link? Which of the three contact surfaces would you delete?
