# Roco brand redesign verification — 2026-10-19

Verified against local development and an isolated optimized production build.
Production services were not changed. No new frontend dependencies were added.

## Responsive coverage

328 recorded layout checks, all with one main region and no document-level
horizontal overflow. Both dark/light themes at 360, 768, 1280 and 1920px:

- 160 client/content checks: overview, personal profile, security settings,
  KYC status/form, subscription statistics, wallet/address, social trading,
  deposit, withdrawal, tickets, chat, support, emergency guide, Academy index,
  article, category, tag, glossary index/detail.
- 104 staff checks: 11 enabled dashboard panels, customer management and the
  Academy article editor. The disabled staff-chat feature remains disabled.
- 56 anonymous checks: homepage/registration, client/staff login, recovery,
  reset with/without a token, and support hub.
- 8 embedded guest-chat entry checks. The anti-spam field remains present;
  its visually-hidden placement no longer expands the RTL document.

Client, staff and public JSON records and representative PNG screenshots are
in ignored `.local/redesign-preview/`. Synthetic fixture accounts/content live
only in the guarded local development database; no customer records were used.

## Interaction checks

- Public/client grouped navigation, existing destinations, profile anchor,
  verified-only financial shortcuts and the unverified KYC status action.
- Mobile dialog forward/reverse Tab wrapping, inert background, Escape and
  focus restoration; no former bottom navigation remains.
- Command palette and customer drawer Tab containment, focus restoration,
  nested overlay dismissal and body-scroll restoration.
- Mobile notification popover bounds; client, social-trading and audit tables
  scroll within labelled keyboard-accessible regions.
- Saved theme/density behavior and readable editor/article text in both themes.
  Semantic text tokens meet 4.5:1 on panel backgrounds; input outlines meet 3:1.
- Existing authentication suite: 22 passed, 0 skipped, using the dedicated local
  `_test` database and delivery doubles. Validation/OTP/cooldown/session/KYC
  behavior was exercised there. No live SMS/email or financial transactions
  were submitted in UI verification.

## Build and restricted-network checks

- TypeScript `--noEmit`: passed.
- Optimized Next.js production build: passed in `/tmp/roco-brand-build/frontend`,
  keeping the running development cache separate. Existing Browserslist data
  warning remains; no dependency updates were made for it.
- Production homepage and login rendered behind a local QA proxy whose CSP
  denied every external origin. Logo, Persian headings and forms rendered;
  all 12 core script/stylesheet resources and the local WOFF2 font returned 200.
  Font metadata confirms variable Vazirmatn. Third-party Academy embeds/images
  remain optional external content and were not part of this offline smoke test.
- Temporary QA listeners were stopped. The normal dev servers remain on
  frontend 3002 / backend 4000 with the private local database.

This is local Chromium verification, not a claim of Safari/iOS/Android device
certification. Physical-device checks and production deployment remain separate.
