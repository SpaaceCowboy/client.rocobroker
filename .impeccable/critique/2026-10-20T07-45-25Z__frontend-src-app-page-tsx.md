---
target: homepage before client login
total_score: 21
max_score: 32
na_heuristics: 7,10
p0_count: 0
p1_count: 2
target_identity: "file:/home/spacecowboy/client.rocobroker/frontend/src/app/page.tsx"
target_fingerprint: "sha256:8310219b633659b8a62ecfb2ca5ef31217d40513bbef7115e394433f8b37335e"
target_path: /home/spacecowboy/client.rocobroker/frontend/src/app/page.tsx
timestamp: 2026-10-20T07-45-25Z
slug: frontend-src-app-page-tsx
---
Method: dual-agent (A: a1b4b4620cef1fc82 · B: ac3c23ec8e0642a01)

Target: `/` logged out (frontend/src/app/page.tsx). Mode: Persuade. Score 21/32 (heuristics 7 and 10 n/a). Dark theme rendered by A; light theme measured by B only for contrast/console; OTP stage and mobile drawer not rendered.

## Design Specificity Verdict
Specific copy and purpose (outage-aware fallback portal, Bale and landline contact); generic visual layer (lime on charcoal, dotted grid, "+" mark, borrowed from rocobroker.com/fa). No regulated-broker trust signals. Detector: 0 findings on page.tsx, Header, ContactSection, Loading, layout.

## Heuristics
1 Visibility of status 2; 2 Match real world 3; 3 User control 3; 4 Consistency 3; 5 Error prevention 2; 6 Recognition 3; 7 n/a; 8 Minimalist 3; 9 Error recovery 2; 10 n/a. Total 21/32.

## Priority Issues
- [P1] No trust signals (licence, legal entity, risk warning, data handling, privacy/terms) while asking for ID documents. Fix: trust band + footer disclosures. Commands: clarify, layout.
- [P1] Server HTML is only a spinner (page.tsx:29); 0 h1 in curl. Fix: render PublicHome server-side when no token. Commands: harden, optimize.
- [P2] Hero headline is a greeting; real message in grey 15px body; banner out-weighs form on mobile; brand name splits across lines. Commands: shape, typeset.
- [P2] Form: ambiguous «ایجاد حساب روکو», steps below fold, native required hides custom errors, no role=alert/aria-invalid, no OTP resend, non-Iranian numbers rejected, inline «ورود» link 24px. Commands: onboard, harden.
- [P3] Ending exits funnel (primary-lime «رفتن به سایت اصلی»), desktop scroll-hint 20px, stray "+", doubled rule, 4 tall contact cards. Commands: distill, polish.

## Evidence (B, port 3457)
No overflow at 390/1440; 0 console errors dark; light-theme hydration warning data-theme (possibly test artifact); 1 h1 after hydration; skip link first; 14/14 Tab stops show focus ring; 0 contrast failures both themes; CLS <= 0.028; reduced-motion CSS honored; 7 of 14 SVGs lack aria-hidden/label; tap targets <44px: desktop scroll-hint 20x20, inline «ورود» 24x23.

## Minor
.req margin-right physical in RTL; JS smooth scroll vs reduced motion untested; eyebrow 12px Persian; devCode dead state; steps are divs not ol; docs say Estedad but code uses Vazirmatn; MAIN_SITE_URL .ir vs email .com.

## Questions
Why a marketing welcome first on an outage-fallback page? Would anyone upload a passport with no licence/entity/data policy? Is the primary audience new registrants or existing clients?
