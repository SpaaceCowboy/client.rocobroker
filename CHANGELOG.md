# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] - 2026-10-20

### Pulse readiness

- Added token-protected `GET /api/pulse-ready` with a time-bounded DB probe and sanitized status. The current portal has no Redis or AXIS/MT5/payment readiness data source, so those signals are reported as unknown. Existing `/api/health` callers retain their response contract.

### NV5 — Nav icons, optical centring, drawer side

- `frontend/src/components/Header.tsx`, `NotificationBell.tsx`, `globals.css`:
  - Every nav item, dropdown row, drawer row and account-menu row has a 16px lucide icon (stroke 1.8, `aria-hidden`) at its start, vertically centred with its label: overview, the four groups, accounts/social/stats, wallet/deposit/withdraw, support/tickets/chat/guide, academy, the public nav and the account menu. «سایت اصلی» also shows an external-link icon and screen-reader text «(در تب جدید باز می‌شود)».
  - Optical centring, measured from 8× screenshots of the drawn glyphs: the avatar initial was 1.5px low (now 0.1px), the wallet pill text 2.4px high (now −0.4px), nav icons and chevrons sit 0.25px from their labels (they were 0.75px), and the bell badge is anchored to the icon (NV2). The account trigger's accessible name no longer fuses the avatar initial with the name.
  - The hamburger moved to the start side beside the logo, the same side the drawer opens from (it was at the far end, opposite the drawer, the hardest corner for a thumb); first focus in the drawer is the close button instead of the logo; the active item in the drawer is a tint without the underline that the rounded corners clipped.
  - Nav items no longer wrap («نمای کلی» broke onto two lines at 1200px with the icons): `white-space:nowrap`, 12px item padding below 1320px.
- Why: critique of the header nav — the text-only nav hurt recognition and the user asked for centred icons; the remaining off-centres were the avatar, pill and badge.
- Verified in headless Chrome with mocked API: header frame and page do not overflow at 1440/1280/1200 and every item stays 58px high, hamburger/brand/drawer geometry and first focus at 390, 15 drawer links all with icons, the public nav's external cue, light and dark screenshots; NV1–NV4 checks re-run after the change; `tsc --noEmit` clean, detector `[]`.

### NV4 — Nav gating, active states and naming

- `frontend/src/components/Header.tsx`, `frontend/src/app/account/layout.tsx`, `globals.css`:
  - Gated groups («حساب‌ها و معاملات», «کیف‌پول») now carry a small lock icon plus screen-reader text «(نیازمند احراز هویت)» for clients who are not approved, so they are not discovered only after a click. The note inside the group follows the KYC state through `kycAction()`: «شروع احراز هویت» → `/kyc`, «پیگیری وضعیت» → `/account/kyc` (pending users were told to «complete» verification), «اصلاح مدارک» → `/kyc`.
  - One highlighted trigger per route: the account menu lights up only for routes no nav entry owns (it used to light up together with «کیف‌پول» on `/account/wallet` and with «حساب‌ها و معاملات» on `/account/social-trading`) and also for `/kyc`. Measured on 12 routes: exactly one active header item on each.
  - Names: the account menu item and tab are both «احراز هویت» (menu said «وضعیت احراز هویت»), the wallet page title matches its nav item («موجودی و آدرس کیف‌پول»), and the dead «حساب سوشال» tab entry that was always filtered out was removed.
  - A client with a stored token no longer sees the public nav (آکادمی / راهنمای اتصال / سایت اصلی) until `/api/auth/me` answers: the nav is hidden while the check runs (`data-checked` + the existing `data-session` flag), and a failed session check shows no nav and the retry button instead of the logged-out nav.
  - The density toggle (it only changes the staff dashboard's list cards) is no longer offered in the client account menu; the logout item is 13px like its neighbours (it was 16px).
- Why: critique of the header nav — gated destinations looked like normal menus, the CTA ignored KYC state, two triggers lit at once, and a slow or failing session swapped in the wrong nav.
- Verified in headless Chrome with mocked API: active-state table for `/`, `/account/*`, `/chat`, `/support`, `/social-trading`, `/wallet/deposit`, `/academy`, `/kyc`; locks and notes for approved / not_submitted / pending / rejected; slow `/me` (nav hidden at 500ms, client nav after), failing `/me` (empty nav + retry), logged out (public nav); account menu contents; `tsc --noEmit` clean; detector `[]`. Not changed: the account tab row stays hidden on the wallet and subscription-stats pages, which the header groups own.

### NV3 — Auth pages get a slim header; KYC progress bar and BackButton fixed

- `frontend/src/components/AuthHeader.tsx` (new), `client-login`, `login`, `forgot-password`, `reset-password` pages: the four sign-in/recovery pages no longer wear the full public header (public nav, theme, «ورود» and the lime «ایجاد حساب» slab on the page that is that form). They now show the brand, the theme toggle and one link to the neighbouring flow: «ثبت‌نام» (client login), «ورود مشتریان» (staff login, which also had no way out), «بازگشت به ورود» (forgot password), «ورود» (reset). Tab stops before the form drop from 7–8 to 4–5.
- `frontend/src/components/BackButton.tsx`: 44px target, `type="button"`, lucide `ChevronRight` with `aria-hidden` (the old inline chevron pointed left, the wrong way for RTL «back»). Without an explicit parent it uses history only when there is some and otherwise goes home, so a direct load can no longer leave the app. `forgot-password` now goes to `/client-login` and `chat` to `/`.
- `frontend/src/app/kyc/page.tsx`, `globals.css`: new `--header-h` token (88px, 82px below 1200px, 78px below 480px); the sticky KYC progress bar is pinned at `top: var(--header-h)`. It was `top-0` at `z-30` under the `z-35` header, so it was hidden behind it as soon as the page scrolled.
- Why: critique of the nav and form pages.
- Verified in headless Chrome with mocked API: header content and heights on the four pages at 1440 and 390 (no `.portal-join`, no `nav`, no overflow, 0 console errors), BackButton 78×44 with the right-pointing chevron, forgot-password Back lands on `/client-login`, chat Back with no history lands on `/`, theme toggle works in the new header, KYC bar visible directly under the header after scrolling at 1440, 1100 and 390; `tsc --noEmit` clean, detector `[]`. The 3px lime top border on the auth card was left as is.

### NV2 — Notification bell: keyboard access, error state, anchored badge

- `frontend/src/components/NotificationBell.tsx` (used by the client header and the staff dashboard), `globals.css`:
  - Notification rows are `<button>`s (they were `div onClick`), so Tab reaches them and Enter/Space opens one (marks it read, then follows its link); the unread dot has an accessible name and the time line is 12px instead of 10px.
  - The «جدید»/«تاریخچه» tabs have `aria-pressed` and, like «پاک کردن همه», a 44px target (they were 28px and 16px).
  - A failed load now has its own state with «اعلان‌ها بارگیری نشد» and a retry button instead of «اعلان جدیدی ندارید»; failures of load, mark-read and read-all are logged instead of swallowed.
  - The bell's accessible name carries the unread count; the badge is `aria-hidden`, anchored to the 16px icon (it sat 5px above it, anchored to the 44px button) and its digit is padded to sit centred.
  - The panel is positioned with logical `inset-inline-end` (and `inset-inline` on mobile) instead of physical `left`/`right`.
- Why: critique of the header nav — the bell was the one path a client could use only with a mouse, and a failed fetch looked like «no notifications».
- Verified in headless Chrome with mocked API (1440 and 390): row/tabs/clear-all all ≥44px, `aria-pressed` toggles, Escape closes and returns focus to the bell, Enter on a row sends `POST /api/notifications/:id/read` and navigates to its link, 500 shows the retry state and retry loads the list, panel stays inside the viewport, `tsc --noEmit` clean, detector `[]`.

### NV1 — Header wallet pill: honest balance, reachable everywhere

- `frontend/src/components/WalletWidget.tsx` (rewritten), `Header.tsx`, `frontend/src/lib/kycAction.ts` (new), `globals.css`:
  - The balance is fetched once for the whole header (`useBalances`, wallet + social account together) and the user comes from the header instead of a third `/api/auth/me` call. A failed fetch shows «—» and, in the panel, «موجودی بارگیری نشد» with a retry button; it never shows «0.00 USDT» any more, and each failure is logged.
  - Clients who are not approved see a plain «کیف‌پول» pill (no number); the panel text and button follow their KYC state through the shared `kycAction()` («شروع احراز هویت» → `/kyc`, «پیگیری وضعیت» → `/account/kyc`, «اصلاح مدارک» → `/kyc`).
  - The pill has a wallet icon, a rotating caret, an accessible name that carries the amount (or the failure), `aria-controls`/`aria-expanded`, a labelled `role="dialog"` panel that closes on Escape (focus returns to the pill) and on outside click. Deposit and withdraw are same-tab links, the `←` glyph and the panel eyebrows are gone, and every panel control is 44px high.
  - The pill now shows from 1200px (it was 1440px). Below that the balance is pinned as the first row of the mobile drawer (`DrawerBalance`, links to `/account/wallet`; error state with retry).
- Why: critique of the header nav — the wallet number is the most important figure in the header, and it showed a fabricated «0.00» for unverified users and failed fetches, had no accessible name and was missing at 1200–1439px and in the drawer.
- Verified in headless Chrome with mocked API (approved at 1440/1280/1200, drawer at 390, wallet 500 and retry, not_submitted/pending/rejected, Escape): header frame did not overflow at 1200, `/api/auth/me` called by header and page only, no console errors on the happy path, `tsc --noEmit` clean, detector `[]`. Not changed: the pill still renders Latin digits as the wallet pages do.

### Staff account CLI (`npm run staff`)

- `backend/src/staff.js` (new), `backend/package.json` (`staff` script): `list [--role]`, `create <email> [--role] [--name] [--username] [--generate]`, `reset <email> [--generate]`, `role <email> <support|admin>` for support/admin accounts.
- Passwords are never taken from argv: hidden prompt (twice), `STAFF_PASSWORD` for non-interactive use, or `--generate` (printed once). Same rule as the API: at least 8 characters and at most 72 bytes.
- `reset` and `role` go through `changeCredentials`, so `sessionVersion` is bumped and every existing token for the account stops working (the older `seed-support.js` update path set the hash without invalidating sessions). `create` refuses an existing email instead of overwriting it; `reset`/`role` refuse non-staff users. Each change writes an `audit_logs` row (`staff.created`, `staff.password_reset`, `staff.role_changed`, with `via: cli` and the OS user).
- Why: support needed a safe way to list, create and reset staff logins without editing the database or using `seed-support.js` (default password, password on the command line).
- Verified against the local dev database with a throwaway account (removed afterwards, with its audit rows): create, login through the running API, reset (old token 401, old password rejected, new password works), role change (token 401), duplicate create refused, short password refused, no-TTY refusal, and the hidden prompt through a pseudo-terminal (no echo). Live sessions on a connected socket are not force-disconnected from the CLI; they fail on their next request or reconnect.

### Signed-in home: recomposed with a mix of cards and open sections (user request: "feels empty and dead")

- `frontend/src/app/page.tsx` (`ClientHome`): the fully open version left the hero as a single right-hand column on wide screens and read as empty. Re-ordered into three bands:
  - Hero: greeting on the start side, the KYC status as one tinted card (lime border for «not submitted», danger border for «rejected») with its CTA inside, on the other side at ≥1024px; stacked on mobile.
  - Actions: four cards (new `ActionTile`; the social-trading icon keeps the lime tile). When the client is not approved, only chat and tickets exist, so the connection-guide card (new `ConnectionGuideCard`, restoring the original «تنظیم پروکسی متاتریدر ۵ و پروکسی اختصاصی ویندوز…» line) fills the other two columns instead of blank space.
  - Help («به کمک نیاز دارید؟»): the contact channels stay an open hairline list (two columns beside the guide card for approved clients; four columns across for the others).
- `frontend/src/components/ContactSection.tsx`: the `compact` variant now renders only the list (heading supplied by the page) and takes `wide` for the four-column case; the logged-out variant is unchanged.
- `frontend/src/app/globals.css`: removed the `.portal-rows` / `.portal-row*` rules from the previous step.
- Why: user feedback on the open layout — wanted cards where they carry meaning (status, actions, help) but not a box around every section.
- Verified in headless Chrome with mocked API (approved at 1760/900/390, not_submitted and rejected at 1440, pending at 390, plus all three fetches failing): 0 targets under 44px, 0 unlabelled SVGs, no truncation, no overflow, 0 console errors; `tsc --noEmit` clean; detector `[]`. Approved page height at 1440 is about 1005px.

### Signed-in home: open, minimal layout (user request: "so many boxes")

- `frontend/src/app/page.tsx` (`ClientHome`): replaced the stack of bordered boxes with an open layout.
  - The KYC status is plain text with a tinted icon and, where relevant, a button (no card, no chip, no coloured border); it is one data-driven `KycStatusRegion` instead of five near-identical blocks. The CTA now sits beside the text instead of at the far edge.
  - The guide banner is a plain inline link; the unread-notifications chip is plain text with a bell, and its error state is a text button.
  - The four quick-action cards became `ActionRow` list rows with hairline dividers (`ul.portal-rows`, two columns from 768px, one on mobile; the primary social-trading icon keeps the lime tile).
- `frontend/src/components/ContactSection.tsx`: the `compact` variant (signed-in home only) is now an open four-column list with hairlines and bare icons instead of four bordered cards. The logged-out page keeps its cards.
- `frontend/src/app/globals.css`: new `.portal-rows`, `.portal-row`, `.portal-row-icon`; removed the now-unused `.portal-link-row` / `.portal-link-row-slim` (added in CH1/CH3).
- Why: the home still read as boxes inside boxes after CH1–CH5. Approved page height at 1440 drops from 1184px to 1002px (390px: 1756px to 1344px).
- Verified in headless Chrome with mocked API (approved/not_submitted/pending/rejected, 1440/900/390, dark and light, plus all three fetches failing): 0 `.sheet` in `main`, rows 78px, 0 targets under 44px, 0 unlabelled SVGs, no truncation, no overflow, 0 console errors; `tsc --noEmit` clean; detector `[]`. The logged-out home is untouched.

### Polish pass — public homepage

- `frontend/src/app/globals.css`: `.field-label .req` used a physical `margin-right`; now `margin-inline-end` (the asterisk precedes the label in RTL, so the gap was on the wrong side).
- `frontend/src/app/page.tsx`: removed the dead `devCode` state (set from the register response, never rendered); the three registration steps are now an `<ol aria-label="مراحل ثبت‌نام">` with `<li>` items (the numbers stay, since the sequence carries information).
- Checked and already fine: no `.eyebrow` or unmarked SVGs left on the public page, `scroll-behavior` is already disabled under `prefers-reduced-motion`, no unused imports, no hydration warnings or console errors in dark/light at 1440, 900 and 390px, and the tab order and focus rings through the register form.
- Not changed, needs a decision: `MAIN_SITE_URL` (`rocobroker.ir`) versus the contact email domain (`rocobroker.com`); `CLAUDE.md` names Estedad while the code uses Vazirmatn.

### CH5 — Signed-in home: craft-floor and accessibility hygiene

- `frontend/src/app/page.tsx`: removed the «نمای کلی حساب» and «دسترسی سریع» eyebrows from the signed-in home; the footer line no longer uses the `.eyebrow` class and, on both homes, now lives in a new `PortalFooter` outside `<main>` (a real page-level `contentinfo`; the logged-out one carries `portal-home` so the signed-in flash guard still hides it). Decorative action-card and chevron icons get `aria-hidden`.
- `frontend/src/components/Header.tsx`, `WalletWidget.tsx`: the literal `←` in «مشاهده وضعیت احراز هویت» and «شروع احراز هویت» became `ChevronLeft` icons with `aria-hidden`; menu/close icons in `Header.tsx`, `NotificationBell.tsx` (including the notification-type icons), `ThemeToggle.tsx` and `MuteToggle.tsx` also carry `aria-hidden` (their buttons already have labels).
- Why: critique of the signed-in `/` — eyebrows and glyph arrows are the generic-template tells, and unlabelled decorative SVGs plus a footer inside `<main>` hurt screen-reader navigation. The H1→H3 jump was already fixed in CH3.
- Verified in headless Chrome with mocked API (approved 1440 dark; logged-out 1440): 0 `.eyebrow`, 0 arrow glyphs in the page text, footer outside `main`, 0 unlabelled SVGs outside labelled controls, no overflow, 0 console errors; `tsc --noEmit` clean; detector `[]`. Not verified: the open wallet dropdown and the unverified-user menu note with the new icons.
- Not done: `←` glyphs on `wallet/deposit`, `wallet/withdraw`, `social-trading`, `account/*` and `CustomerDrawer` (outside the home page).

### CH4 — Signed-in home: duplicated routes and contact block removed

- `frontend/src/app/page.tsx`: removed the two-card row below the quick actions. «راهنمای اتصال اضطراری» (Bell icon, alarmist wording) duplicated the one-line guide row, and «اطلاعات و امنیت حساب» (reused the KYC shield icon) duplicated the header's account menu («اطلاعات شخصی» / «امنیت و تنظیمات»). `/connection-guide` now appears once in the page body (plus the header Support menu).
- `frontend/src/components/ContactSection.tsx`: new `compact` prop used only by the signed-in home — a small «راه‌های تماس با پشتیبانی» heading, no lede, tighter padding, same four contacts and links. The logged-out home keeps the full heading and lede.
- Why: critique of the signed-in `/` — about 11 link targets in three competing groups, and the contact block's H2 was the same size as the page H1.
- Verified in headless Chrome with mocked API (approved 1440/390 dark+light, pending 1440 light): 1 guide link in `main`, no account row, 4 contact cards, no truncation, no overflow, 0 targets under 44px, 0 console errors; the logged-out page still shows the full contact heading and lede; `tsc --noEmit` clean; detector `[]`. Approved page height at 1440 dropped from 1525px to 1246px (390px: 2283px to 1890px).
- Not changed: the quick-action cards for chat and tickets still repeat entries in the header Support menu; they carry the live ticket count and are the page's actions.

### CH3 — Signed-in home: status-first layout

- `frontend/src/app/page.tsx`: the KYC state now has one region directly under the H1 (new `KycStatusRegion`, an `h2` with the status chip inside it), instead of a 12px chip at the far edge plus a card for two of the four states.
  - not_submitted and rejected keep their copy and primary CTA (rejected still uses the CH2 reason/retry states).
  - pending (previously nothing) now says the documents are in the review queue, that a portal notification is recorded when the result is announced (the backend `notify()` on approve/reject), that no action is needed meanwhile, and links to chat. No review time is stated because none exists in the project.
  - approved is a compact one-row confirmation with the same chip; an unknown status shows a neutral «نامشخص» region with a chat link.
  - The guide banner moved below the status region and became one 44px row (`Globe` icon, «اگر پرتال یا متاتریدر باز نمی‌شود: راهنمای اتصال با اینترنت ملی», `ChevronLeft`), replacing the 112px two-line banner with its eyebrow and literal `←`. The unread-notifications chip moved under the greeting.
  - Local status label maps moved to module-level `KYC_LABEL` / `KYC_CHIP`; decorative icons carry `aria-hidden`.
- `frontend/src/app/globals.css`: `.portal-link-row-slim`; removed the unused `.portal-connection-banner` rules (base and 767px).
- Why: critique of the signed-in `/` — a client's first question is where they are in verification, and the page led with a generic guide banner; pending users got nothing, and the outline jumped from H1 to H3.
- Verified in headless Chrome with mocked API (not_submitted, pending, rejected, approved, unknown status; dark/light at 1440 and 390px): outline H1 → H2 → H2, no overflow, 0 targets under 44px, 0 console errors; the primary CTA sits inside the first 844px on mobile in every state (pending at y≈600, banner below it); `tsc --noEmit` clean; detector `[]`. Not verified: real screen readers and the production build.

### CH2 — Signed-in home: failures and bad data no longer read as "nothing"

- `frontend/src/app/page.tsx` (`ClientHome`): the tickets, notifications and rejection-reason fetches now load and fail independently (`ok | loading | error` each) instead of one `Promise.all` with `.catch(() => empty)`. Each failure is logged with `console.error`.
  - Tickets failure: the card says «وضعیت درخواست‌ها بارگیری نشد» (the link still works).
  - Notifications failure: a 44px chip button «اعلان‌ها بارگیری نشد · تلاش مجدد» that retries; a slow tickets call no longer delays the unread chip.
  - Rejected users: «دلیل رد مشخص نشده است.» is shown only when the API really returns an empty reason; a failed load shows «دلیل رد بارگیری نشد.» with a retry button, and the «اصلاح و ارسال مجدد» CTA stays available.
  - Empty or blank `firstName` renders «خوش آمدید» without the dangling comma; an unknown `kycStatus` shows «نامشخص» instead of an empty chip label; the H1 wraps long unbroken names (`overflow-wrap:anywhere`, parent `min-w-0`).
  - Removed the unused `overview.loaded` state and the swallowed `kycData` catch; decorative bell icon gets `aria-hidden`.
- Why: critique of the signed-in `/` — on the national network partial failures are normal, and the page used to tell a rejected user their rejection had no reason and a user with open tickets that they had none.
- Verified in headless Chrome with mocked API (dark/light, 1440 and 390px): each failure case and its retry, slow-tickets independence, rejected reason ok/empty/error, empty/blank name, unknown status, 60-character unbroken name (no overflow at 390 or 1440), 0 console errors on the happy path; `tsc --noEmit` clean; detector `[]`. Not covered: a real backend failure and the production build.

### CH1 — Signed-in home: broken bottom cards

- `frontend/src/app/page.tsx`: the two bottom links («اطلاعات و امنیت حساب», «راهنمای اتصال اضطراری») now use a dedicated `portal-link-row` class instead of `list-item flex items-center gap-4`.
- `frontend/src/app/globals.css`: new `.portal-link-row` (flex row, same border/radius/hover as `.list-item`); `.list-item` gets `list-style:none`.
- Why: Tailwind's `list-item` display utility shares the project's `.list-item` class name and wins over both `flex` and the project's `display:block`. The cards computed `display:list-item`, stacking icon, title and chevron vertically and drawing bullet markers outside the card edge. The `list-style:none` stops the same bullets on the other `.list-item` anchors (staff dashboard task links); the global class name was left alone to avoid touching 14 call sites.
- Verified in headless Chrome with mocked API (approved state, dark/light at 1440 and 390px): rows are `display:flex`, 74px high, icon at the start and chevron at the end on one line, no overflow, 0 console errors; a synthetic `a.list-item.block` computes `list-style:none`. Detector `[]`. Staff dashboard pages were not opened.

### PH5 — Public homepage ending and chrome

- `frontend/src/app/page.tsx`: the page no longer ends on a primary-lime button that leaves the funnel. The closing band offers the primary «ثبت‌نام در پرتال کلاینت» (jumps to the card and focuses the first field; the plain `#register` hash still works without JS) next to a ghost «رفتن به سایت اصلی» with a drawn `ArrowLeft` icon instead of the «←» glyph. Removed the three `<hr>`s that doubled the hero and contact borders.
- `frontend/src/components/ContactSection.tsx` (shared with the signed-in home): the four 160px tall cards became compact 78px rows in a two-column grid (one column on phones), no truncation at any width tested, and the «تماس با ما» kicker above the heading is gone. Contacts, links and Persian copy are unchanged.
- `frontend/src/app/globals.css`: removed the decorative «+» (`.portal-hero::after`); `.portal-contact-card` 76px min-height; new `.portal-closing`.
- Why: critique of `/` — P3 ending, chrome and contact-card cleanup. Full page height drops from 1838px to 1777px (desktop) and from 3026px to 2510px (390px).
- Not done on purpose: «support hours» and a trust line in the closing band. Neither exists in the project and I will not invent hours or claims; the trust line belongs to PH4.
- Verified in headless Chrome (dark/light at 1440, 900, 390px): no overflow, 0 `hr` in `main`, no «+», closing buttons 46px/44px high, CTA lands focus in the first-name field with the card in view, 0 console errors; the PH1 mocked flows still pass; detector clean; `tsc --noEmit` passes.

### PH3 — Public homepage registration card

- `frontend/src/app/page.tsx`: the card is now titled «ثبت‌نام در پرتال کلاینت» (was the ambiguous «ایجاد حساب روکو»; the «شروع دسترسی» kicker is gone). Directly under the title, returning clients get «قبلاً ثبت‌نام کرده‌اید؟ ورود به حساب» (previously a small «ورود» link at the very bottom of the card, ≈y=1215px on mobile). A one-paragraph expectation note precedes the fields: after phone verification you set an email and password and upload the front and back of the national ID plus a selfie holding it (the three images `/kyc` actually requires). The OTP step heading is a real `h2` instead of an eyebrow `div`.
- `frontend/src/app/globals.css`: `.portal-login-line` / `.portal-login-link` (44px target, measured 93×44); `.field-hint` gets `text-wrap:pretty`.
- Why: critique of `/` — P2 form promise unclear, steps below the fold, 24px «ورود» target. No time estimate is stated: none is measured, and an unverified claim on a regulated KYC flow is worse than none.
- Verified in headless Chrome (dark/light at 1440, 900, 390px): no overflow, no eyebrow in the card, 44px login link, 0 console errors; the PH1 mocked flows (field errors, OTP/resend, error mapping, token holder) were rerun and still pass; detector clean; `tsc --noEmit` passes. The copy is new Persian text for the user to review.

### PH2 — Public homepage hero and hierarchy

- `frontend/src/app/page.tsx` (`PublicHome`): replaced the greeting headline («به صفحه جایگزین کلاینت پرتال … خوش آمدید») with a calm, specific one — «ثبت‌نام و احراز هویت روکو، حتی با اینترنت ملی» — and a 16–18px lede that states the outage reason and the next step (same facts as before, reworded). Removed the «پرتال جایگزین» kicker (repeated «جایگزین», and kickers above headings are off-brand for this pass), the full-width connection-guide banner above the hero (now a single 44px text link under the lede; the header nav still links the guide) and the desktop scroll-hint chevron (20px target, decorative). `ClientHome` keeps its banner unchanged.
- `frontend/src/app/globals.css`: `.portal-hero-lede` and `.portal-hero-link`; `.portal-hero-title` capped at 56px with `text-wrap:balance`.
- Why: critique of `/` — P2 hero hierarchy; the key message sat in 15px grey text under a greeting and the banner outweighed the form. Result at 390px: the register card now starts at y=448 (was ≈720); at 1440×900 the whole card is in the first viewport.
- Verified in headless Chrome (dark/light at 1440, 900 and 390px): no horizontal overflow, 1 `h1` (2 lines desktop/mobile, 1 at 900px), link target 44px, link contrast uses `--accent-ink`, 0 console errors; detector clean; `tsc --noEmit` passes. The headline and lede wording is new Persian copy for the user to review.

### PH1 — Public homepage hardening (critique of logged-out `/`)

- `frontend/src/app/page.tsx`: the logged-out page is now server-rendered (hero, form, steps and contact are in the HTML) instead of a spinner until a client effect ran. Only visitors holding a token wait on `/api/auth/me`. The register form is now `noValidate` with per-field Persian errors (`aria-invalid`, `aria-describedby`, `aria-required`), focus moves to the first invalid field, errors clear as the field is edited, and server errors use `role="alert"`. OTP step: digits are normalised (Persian/Arabic-Indic → ASCII, non-digits dropped), a short code is caught before a request, a resend button with a 60 s countdown (re-uses `/api/auth/register`, honours a 429 `retryAfterSeconds`), and «تغییر شماره» clears the stale code and error. Register, verify-OTP and `/me` calls have a 20 s timeout. The mobile field states that SMS goes only to Iranian numbers and links to support (`#contact`) for everyone else. Name inputs gained `autoComplete` and `maxLength`.
- `frontend/src/lib/api.ts`: new `friendlyError()` maps network failures/timeouts and 5xx to Persian recovery text; `Header.tsx` session error uses it too, so raw `HTTP 502` / `Failed to fetch` no longer reach visitors.
- `frontend/src/app/layout.tsx` + `globals.css`: the inline theme script also flags `<html data-session="1">` when a token exists, and CSS hides `.portal-home` for those visitors so clients never see a register-form flash before `/me` resolves (the flag is removed after a logout in the same SPA session). `<html>` gets `suppressHydrationWarning` because that script mutates it before hydration (this also removes the light-theme `data-theme` hydration warning seen in the critique). New `.field-error` / `.field-hint` / `[aria-invalid]` styles.
- Why: critique of `/` (21/32) — P1 spinner-only SSR HTML, P2 weak form errors/recovery. Backend validation (`09xxxxxxxxx` only) is unchanged on purpose.
- Verified in headless Chrome against the dev server with all `/api/*` calls mocked (no SMS sent, no DB writes): SSR HTML contains h1/form and no spinner; empty submit shows 3 field errors, focus on first, 0 API calls; resend shows ۶۰ → ۵۸ s countdown; OTP `۱۲۳abc45۶۷` → `123456`; short code makes 0 verify calls; bad code keeps the form usable; network failure, 502 (non-JSON) and 429 show mapped Persian messages with input preserved; token holder sees spinner (no form) during a delayed `/me`, then the client home; `/me` 502 shows the friendly message in both page and header; no overflow at 390px, dark and light; 0 console errors; detector clean; `tsc --noEmit` passes. Not run: `next build` (dev server shares `.next`), a real SMS round trip, and the mobile drawer.

### Six-tab support client profile

- `frontend/src/app/dashboard/customer/[id]/page.tsx`: regrouped the full client workbench into Profile (including admin-only credentials), KYC, Accounts/Finance, Tickets, Chat, and Notes/Activity. Identity/contact details remain above navigation; the latest-note preview moves into Notes/Activity. Wallet, editor actions, confirmations and independent resource retries retain their existing behavior; the quick drawer is unchanged.
- URL-backed `tab=profile|kyc|financial|tickets|chat|activity` selection supports reloads and browser history, with Profile fallback for missing/unknown values. Panels mount on first visit and remain hidden/mounted thereafter to retain local drafts and file selections; a customer-keyed content boundary resets state when navigating between clients.
- `frontend/src/app/globals.css`: minimal underlined, horizontally scrollable RTL tab navigation with 44px controls, labelled tab/panel associations, roving keyboard focus, RTL arrow navigation and Home/End support.
- Verified browser-only synthetic profiles: all six tabs, profile edit draft retention, one visible panel, Back/Forward, direct tab reload, invalid-tab fallback, RTL arrow activation, customer isolation, support credential restriction and mobile dark/light layouts without horizontal overflow. TypeScript and isolated production build passed. Existing mutation handlers were preserved rather than exercised against customer records.

### Compact ticket search and filters

- `TicketsPanel.tsx`: replaced three stacked chip/search rows with a compact toolbar: underlined status buttons, labelled search and a native category selector retaining all nine options. Existing search debounce, filtering and pagination behavior are preserved.
- `globals.css`: added scoped queue-toolbar styles with 44px controls and responsive wrapping. Verified status selection, all category options and no horizontal overflow at 1440px/390px; desktop toolbar is 53px high and mobile 101px.

### LS1–LS3 — Staff dashboard readability and quieter color

- `globals.css`: staff dashboard small labels use 13px; conversation labels/timestamps use 13px and message/composer text 15px. Shared note, ticket and online-chat threads use softer graphite surfaces in dark mode and existing light-mode equivalents. Decorative italic heading text is neutral within the staff dashboard.
- `Sidebar.tsx`: neutral count badges and larger upcoming labels reduce visual noise while retaining lime selection cues. `dashboard/page.tsx` and `StaffMenu.tsx`: move the existing persisted theme switch into the header.
- Verified local online-chat desktop rendering, 13px timestamps, dark/light switching and persistence, and mobile layout without horizontal overflow. TypeScript passed.

### Restore themed online-chat background

- `ChatPanel.tsx`: removed the white-thread trial at the user's request. The message area again follows the dashboard theme, retaining the minimal conversation redesign.

### White online-chat thread trial

- `ChatPanel.tsx`: the live-message area uses the existing light-theme tokens with a white background, dark text and soft gray messages, including in the dark dashboard. The header/composer retain the dashboard theme; tickets and internal notes are unchanged.

### CV1 — Minimal internal-note detail

- `TasksPanel.tsx`: compact title/customer/status header, a dedicated close button, description and revision history in the scrollable content, neutral comment messages and an anchored composer. Category, status, assignment and the labelled delete action move into «جزئیات و مدیریت یادداشت»; all remain accessible. Title editing uses a real button.
- Verified note comment sending/clearing, description editing, Enter/Space disclosure operation, and desktop/mobile dark/light layout with synthetic records.

### CV2 — Minimal online-chat detail

- `ChatPanel.tsx`: neutral incoming/outgoing messages, concise sender/time metadata, one bottom composer with attachment controls, and a compact identity/status header. Transfer and close live under «مدیریت گفتگو» instead of competing with the composer. Empty/read-only/closed/error/typing states remain explicit; conversations use a labelled live log.
- New shared `Conversation.tsx` and scoped `.conversation-*` rules in `globals.css` establish the layout, message treatment, accessible management disclosure and composer for all three staff panes. Roco tokens and other client/staff chat bubbles remain unchanged. `docs/design-tokens.md` records the scoped treatment.
- Verified live-message send/ack/cleared draft and all four desktop/mobile, dark/light layouts. Screenshots are saved in ignored `.local/conversation-preview/`.

### CV3 — Minimal ticket detail

- `TicketsPanel.tsx` and `ThreadMsg.tsx`: subject/customer/status/assignee are grouped in the header; status and transfer use a compact disclosure. The thread and composer reuse the neutral conversation components; private notes have a lock label, dashed full outline and an explicit staff-only audience hint.
- Reply sending has a pending guard; sending disables composer editing to preserve the submitted draft. Failed replies keep text and recover the send control. Status selection now reflects the persisted response in the selected ticket (previously the open detail could keep the old status). Existing Enter/Shift+Enter behavior and separate live-chat attachment uploads remain.
- Verified private-note persistence, status updates, failed-send draft retention, attachment selection/removal, mobile RTL bounds and settled light-theme text. TypeScript and isolated production build pass. Impeccable's scan found no issues in the changed components; four existing global-CSS findings (alert/list side accents and bounce easing) remain outside this scope. Synthetic conversation records were removed; no dependencies or backend changes in this redesign.

### Overview cards in one desktop row

- `frontend/src/components/dashboard/OverviewPanel.tsx`: use five columns at the existing desktop breakpoint so all five queue cards share one row; smaller-screen layouts are unchanged.

### DC8 — Queue selection, deep links and reconnect recovery

- Ticket, chat and KYC list refresh/filter effects preserve the detail selection. Ticket links choose the target's actual queue; taskId links now fetch and select the task even when it is closed. Stale list responses are ignored when filters/pages change.
- Added role-guarded `GET /api/chat/rooms/:id` and `GET /api/kyc/:id` so links resolve an exact target beyond page one. Chat acceptance updates the selected room and assignee before switching to the active queue. Chat and ticket sockets rejoin their selected conversation on connect; chat also reloads history and preserves the unsent draft.
- Verified in local Chrome: closed-task and ticket deep links retain details, accepting a synthetic chat keeps the composer, and forcibly closing the browser WebSockets preserves a draft and receives a new fixture-client message after reconnect. Temporary QA fixtures are removed after verification.

### DC10 — Consistent protected actions and provider validation

- Extended `ConfirmChangeModal` for optional reasons, destructive actions and client-facing reason hints; `ConfirmActionHost` supplies the same accessible dialog to queue/catalog actions. Replaced native dashboard confirm/alert calls for chat close, task/provider/enrollment deletion and academy deletion/upload feedback. Credentials and KYC re-trigger confirmations reuse the shared component; KYC queue decisions also require an explicit confirmation.
- Social approval/suspension and copied-position changes now require an audited reason in both support UI and backend. The suspension button names the actual state instead of calling it rejection; status changes notify the customer. Balance protections remain; staff wallet-address handling was excluded and is unchanged.
- Provider forms retain blank values and validate before save. `providerValidation.js` independently rejects blank/null/malformed numbers, invalid precision, negative values, invalid percentages and integer overflow. Values stay strings through validation to the existing Postgres columns. Creation/edits require a reason and store before/after audit details. Removed unconditional verification text and shield badges on staff/public provider cards because no verified-status source exists.
- Task save/comment/history/delete failures now show feedback and retain editable drafts. Browser verification covers social reason gating/persisted approval, provider blank rejection and diff confirmation, chat-close confirmation/cancellation, and actual API validation. `providerValidation.test.js` covers boundary/precision/locale cases. Final checks: TypeScript and isolated production build pass; money/provider unit tests pass; the UI detector returns zero findings. Exact audit jumps, KYC confirmation, credentials LTR diffs and a focused 390px RTL destructive-dialog check also pass. The temporary QA server was stopped and all dedicated fixture records removed. Destructive button text uses the theme background colour for contrast on the danger fill. No schema/dependency changes.

### DC9 — Queue counts, oldest-first ordering and KYC pagination

- `statsController` now counts active, unassigned tickets for the dashboard badge; the default tickets query uses exactly that predicate and excludes resolved/closed tickets. Overview labels explain this count and that guest chats are a subset of pending chats. Included the previously uncommitted correction removing guest double-counting.
- Pending ticket/chat/KYC queries order oldest-first with a stable ID tie-breaker; active/archive order stays unchanged. KYC gains bounded page/limit handling and reachable previous/next controls, including empty-page recovery after review. `QueueWait.tsx` shows elapsed wait minutes and updates each minute.
- Verified with 51 synthetic KYC requests: first page shows 50, next page is reachable and shows wait time. API checks confirm oldest-first order and exact equality between ticket badge and default queue total.

### DC7 — Customer section failures and complete ticket history

- Added `useCustomerResources.ts` and `CustomerSectionState.tsx`; profile and drawer now load sections independently with labelled loading/error/retry states, cancel stale customer responses, and hide editors for unavailable data. A failed wallet fetch can no longer offer creation. `CustomerTasks` and `AuditTimeline` also have retryable load failures.
- Both customer views request `/api/tickets?clientId=…&limit=50` and follow all response pages instead of filtering the global first page. The full list is shown only after all pages succeed.
- Verified in local headless Chrome using a dedicated synthetic customer: both views show all 52 tickets; blocked wallet loads show errors, no create button; retry restores the genuine empty state. Staff wallet-address protection is excluded by request.

## [Unreleased] - 2026-10-19

### Dashboard polish: dialogs, chips, logical edges, digits (DC6, from dashboard critique)

- Dialogs: `hooks/useModalFocus.ts` takes an optional `onClose` and closes the topmost modal on Esc (existing callers are unaffected). The four overlays that were plain `div`s now have `role="dialog"`, `aria-modal`, a labelled title, focus containment and Esc: the credentials confirm and KYC re-trigger modals in the customer workbench, the create-note modal in `TasksPanel`, and the one in `CustomerTasks`.
- Filter chips: `aria-pressed` added to every remaining chip group — tickets (queue + category), chat, tasks (status + category) and the open/closed toggle inside a task.
- Logical edges: `.list-item.status-accent-*` use `border-inline-start` (same place in RTL, correct if the layout is ever LTR); the selected-row marker is mirrored under `:root[dir=rtl]` since a shadow offset is physical (still on the opposite edge from the status accent, as before). `CustomerDrawer` uses `border-s-2 ps-3`. The two reply-quote bars in `StaffChatPanel` became a quiet full border with an accent sender name — the design detector still flagged a one-sided `border-s-2`, and the dashboard now scans clean (0 findings; was 2).
- Digits: `lib/time.ts` used `fa-IR-u-nu-arab` for older dates, producing Arabic-Indic ٤٥٦ next to the Persian ۴۵۶ hours/minutes in the same string; it now uses `fa-IR` (the calendar was already Jalali — the old comment said Gregorian). Pagination in tickets, chat and clients and the provider stats / social-trading balance column use Persian digits instead of Latin or `en-US`. Client-facing pages are untouched.
- Sidebar group labels lose the meaningless `uppercase tracking-wider` on Persian text and go from 10px to 12px.
- Verified: TypeScript clean; detector 0 findings; headless Chrome against the local dev server: computed list-item styles (3px start border on the right in RTL, selected marker on the left), no Arabic-Indic digits on the audit page, every chip in tickets/chat/tasks has `aria-pressed`, all four dialogs expose role/label with focus inside and close on Esc without saving (a temporary approved KYC row was created for the re-trigger check and removed). Not exercised: pagination text (the local data fits one page) and an LTR layout.

### Silent failures and false "queues empty" (DC5, from dashboard critique)

- Shared pieces: `components/dashboard/EmptyState.tsx` gains `PanelError` (message + «تلاش دوباره», `role="alert"`) and `lib/toast.ts` gains `reportError(label, e)` — logs the status (never a body) and toasts once per 8s per label — so a failure nobody is waiting on is no longer swallowed. The KYC and audit panels' local copies of the retry state now use `PanelError`.
- A failed list load now shows an error with retry instead of the empty message in `ChatPanel`, `TicketsPanel`, `ClientsPanel`, `TasksPanel`, `ProvidersPanel`, `academy/PostsList` (plus KYC and audit, done earlier). Previously every one of these ended in `.catch(() => {})` and read «چتی نیست.» / «تیکتی نیست.» etc.
- Silent refresh: `ChatPanel`, `TicketsPanel` and `TasksPanel` took `load()` on every socket push, which set `loading` and replaced the whole list with a skeleton — rows vanished under the cursor mid-shift. Pushes, `panel:refresh` and post-action reloads now call `load(true)` (no skeleton; a failed background refresh reports once via `reportError`). Verified with a mutation observer: 0 skeletons on refresh events, 1 on a deliberate filter change.
- Actions: accept / transfer / reply / status in `TicketsPanel` and accept / close / transfer / open-room in `ChatPanel` had no error handling (unhandled rejections, no feedback). They now toast the server's message and resync; the typed ticket reply is kept on failure. `TasksPanel.openTask` likewise.
- Overview: `page.tsx` no longer defaults counts to zero. `tasksUnread` is `null` until loaded; a failed stats or task-count fetch shows «وضعیت صف‌ها نامشخص است» with a retry button (cards show «—»), or «آخرین به‌روزرسانی ناموفق بود» if older numbers are on screen — it never says «صف‌های کاری خالی است» for a failure. (Correction, found by the re-run critique: an earlier version of this change also added `pendingGuestChats` to the «مورد نیازمند توجه» total, which double-counted waiting guests because `pendingChats` already includes them; reverted — guests were never omitted.) Fixed the duplicate React `key="chat"` on the two chat cards.
- Connection: the offline banner is now `role="status"` at 14px (was an 11px `eyebrow`), and `lib/socket-context.tsx` reports offline after two consecutive `connect_error`s — previously a socket that never connected stayed silent forever (offline was only set after a first successful connect).
- Secondary fetches (agent lists, category/tag lists, deep-link loads, customer tasks) now `reportError` instead of an empty catch.
- Verified: TypeScript clean; headless Chrome against the local dev server with requests blocked via CDP: stats blocked → «نامشخص» chip, «—» cards, toast, and recovery after retry; each of tickets, chat, clients, tasks, KYC, providers and audit shows its error + retry and never its empty message, and retry recovers; socket blocked → status banner at 14px. Not exercised: the action-failure toasts (accept/transfer/reply/status), and the `academy/PostsList` retry.

### Balance editors can no longer save a zero (DC4, from dashboard critique)

- Root cause: `WalletEditor` and `SocialEditor` (customer workbench) stripped every non-ASCII digit as the staff member typed — a Persian-keyboard «۱۲۵۰» vanished — and saved `Number(text) || 0`, so an empty or garbled field wrote a zero balance with no confirmation. The backend accepted whatever number arrived.
- Backend: `lib/validation.js` gains `parseDecimal` (plain finite amounts only, ≤ 12 integer / 8 decimal digits, Persian digits converted, returned as text so DECIMAL(20,8) never takes a float round-trip), `parseCount` and `decimalEquals` (exact comparison with DB strings). `PATCH /api/wallet/user/:userId` and `PATCH /api/social-trading/user/:userId` now reject an invalid amount with 400 naming the field instead of coercing it, and **require a `reason` (≥ 3 characters) whenever a balance, profit, fee or P&L value actually changes**; the reason is stored in the audit row (`details.reason`, shown in the audit panel) and is not sent to the customer. Status/notes/address-only edits and the approve/reject quick buttons are unaffected. New `backend/test/money.test.js` covers the helpers. Negative amounts remain allowed as before.
- Frontend: new `lib/amount.ts` (digit/separator normalisation as you type, strict parse mirroring the backend, exact compare), `components/dashboard/AmountField.tsx` (labelled numeric input with inline error, `aria-invalid`, LTR) and `components/dashboard/ConfirmChangeModal.tsx` (accessible dialog with `useModalFocus` and Esc; before → after list and a required reason). Both editors use them: typing «۱۲۵۰٫۵» yields `1250.5`; an empty or invalid field shows an error and sends nothing; a changed money value opens the confirmation instead of saving. Editors start from the trimmed value (`2500`, not `2500.00000000`). View mode shows Persian digits with at least 2 decimals (up to 8) instead of float `toFixed(2)`; `formatDecimal` gained an optional minimum-fraction argument (default unchanged).
- Verified: TypeScript clean; unit test passes; API against the local backend: empty, `abc`, `null`, `1e5` → 400; changed balance without reason → 400; same value without reason → 200; changed with reason → 200 and restored. Headless Chrome with a synthetic provider/enrollment (removed afterwards, balances restored): Persian input normalised, empty save blocked with an inline error and no request, modal shows 2,500.00 → 2,600.50, confirm disabled until a reason is typed, Esc closes it without saving, focus lands inside the dialog, social balance saved only after confirmation, no horizontal overflow at 390px. Not exercised: the wallet-creation path for a customer with no wallet, and non-Chrome browsers.

### Audit log: money, credentials and customer context (DC3, from dashboard critique)

- `backend/src/controllers/statsController.js` (`auditLog`): `entity` now accepts a comma-separated list (capped at 12) so the panel can filter by area. Each item gains `customer: { id, name }`, the client the entry is about, resolved through the ticket/chat/KYC/wallet/social-trading/client-account/task records with a fallback to ids stored in `details` (for deleted records). Only `role = 'client'` users resolve, so staff-targeted rows don't link to a customer workbench. Four extra batched lookups per page; no schema change.
- `frontend/src/components/dashboard/AuditPanel.tsx` rewritten:
  - Filter chips are areas — «مالی و حساب‌ها» (wallet, social trading, client accounts), «کاربران و هویت» (user, KYC), «پشتیبانی» (ticket, chat, task), «محتوا و کاتالوگ» (posts, categories, tags, providers) — with `aria-pressed`. This replaces the three chips KYC/TICKET/CHAT, so KYC rows now live under «کاربران و هویت».
  - Persian labels for every action the backend audits (previously 11 of ~45) plus entity names; an unknown action still shows its raw key in monospace instead of hiding it.
  - Rows expand (a real button with `aria-expanded`, not a `div role=button`) to show a labelled before → after diff of the changed fields only, any other scalar context (reason, title, previous status…), the raw action key and IP, a «پروفایل {name}» link to `/dashboard/customer/<id>`, and «باز کردن در …» for KYC/ticket/chat. Rows with nothing to show stay static. Money fields use Persian digits via `formatDecimal`; emails/mobiles/addresses render LTR; UUIDs are shortened; keys matching password/hash/token/secret/otp never render, even if a row carries them.
  - Behaviour change: clicking a KYC/ticket/chat row used to jump straight to that item; it now expands first, and the jump is the «باز کردن در …» button inside.
  - Load failures show an error with retry; socket refreshes are silent so an open row stays open; pagination uses Persian digits.
- Why: critique P1 — the log was blind to wallet, credential, profile, social-trading and account changes (raw keys, details cut at 40 characters, no diff, no way to the customer). Item 11 (actor and date-range filters) is still open.
- Verified: TypeScript clean; backend syntax check; API returns only the requested entities and resolves the customer; headless Chrome against the local dev server with six synthetic audit rows (removed afterwards): wallet balance 1,250 → 0 diff, credentials diff with an injected `passwordHash` not rendered, social-trading status/balance diff, KYC reason, unknown action shown raw, group filters, jump to the KYC tab, customer link target, no horizontal overflow at 390px. Not exercised: pagination beyond one page, and rows whose customer record has been deleted.

### Persian-layout dashboard shortcuts (DC2, from dashboard critique)

- `frontend/src/app/dashboard/page.tsx`: Ctrl/⌘+K now matches `e.code === 'KeyK'` (or `e.key` k, for layouts that remap letters). On a Persian layout `e.key` is `ن`, so the palette shortcut never fired.
- `frontend/src/components/dashboard/CommandPalette.tsx` (`useTabDigitShortcuts`): digit shortcuts match `e.code` (`Digit1–9` / `Numpad1–9`) instead of `e.key`, which is `۱–۹` on a Persian layout. They now also ignore Shift, IME composition, `<select>` focus, and any open `aria-modal` dialog (previously a digit pressed under the KYC viewer or drawer switched the tab behind it).
- `frontend/src/components/dashboard/Sidebar.tsx`: new exported `sidebarTabOrder(role)` is the single source for the 1–9 order — the sidebar's own order minus disabled and role-gated items. `page.tsx` uses it instead of its own hard-coded list, which differed from the sidebar (key 5 hit the disabled staff chat and rendered a blank `<main>`; keys 5/6 were swapped against what the sidebar showed). Each enabled item now prints its Persian digit and carries `aria-keyshortcuts`; the desktop `<nav>` got an `aria-label`. Sidebar widened `w-52`→`w-56` so «یادداشت‌های داخلی» doesn't truncate next to the digit.
- Why: critique P1 — shortcuts were dead on the keyboard layout the staff actually type in, and undiscoverable.
- Verified: TypeScript clean; headless Chrome against the local dev server with synthetic key events carrying Persian `key` values and physical `code`s: digits 1/2/5/6/9 and Numpad3 open the matching sidebar item, Shift+4 is ignored, Ctrl+`ن` and Ctrl+k both open the palette, digits do nothing under an open modal or in a focused input, no label truncation or horizontal overflow at 1440px and 800px. Not verified on a real OS-level Persian layout or in Safari/Firefox.

### KYC review surface (DC1, from dashboard critique)

- Added `frontend/src/components/dashboard/KycDocViewer.tsx`: a full-size ID viewer (modal with focus containment via `useModalFocus`, Esc closes only the viewer, arrow keys cycle documents, click/button zoom) with the declared name, national ID, birth date and address beside the image, so the reviewer compares without leaving it. On phones the document switcher leads the side panel.
- Reworked `frontend/src/components/dashboard/KycPanel.tsx`:
  - **Reject now requires a reason** (matches the customer workbench); four common-reason chips fill the field and stay editable. Approve and reject are separated at opposite ends, reject styled with `--danger`; the visible label says the reason is shown to the client. Approve no longer sends the unused reason field.
  - Double-submit guard (`busy`), success/error toasts, and **auto-advance** to the neighbouring request after a decision; a «همهٔ درخواست‌ها بررسی شده‌اند.» status when the queue empties. A 409 (already reviewed elsewhere) clears the selection and resyncs.
  - Fixed the invalid `<button>` nested in `<button>` in the queue: the row is now a `div` with a stretched select button, so the name link to the customer drawer still works.
  - Load failures show an error state with retry instead of silently showing «موردی نیست.»; socket-driven refreshes are silent, so the list no longer flashes to a skeleton under the cursor. The reason field is reset when selecting a different applicant (it previously carried over). Persian `alt`/aria labels replace enum keys; status chips expose `aria-pressed`.
- Why: critique P1 — the KYC queue is the highest-stakes surface and had 112px thumbnails, no zoom/compare, optional reject reason, and no feedback after a decision.
- Verified: TypeScript clean; exercised in headless Chrome against the local dev server with three synthetic submissions (removed afterwards): queue/selection, no nested buttons, viewer dialog semantics, arrow/Esc/zoom, reject disabled until a reason, approve/reject persisted via API with the reason and user `kycStatus`, auto-advance, queue-cleared message, no horizontal overflow at 390px. Not exercised: the 409 path, and focus restoration after closing the viewer by real mouse click.

### Customer profile access

- Fixed `frontend/src/components/CustomerDrawer.tsx`: «مدیریت پروفایل ←» is always available for a loaded customer; only the staff-chat share button depends on `STAFF_CHAT_AVAILABLE`. This restores profile access while hiding the unavailable sharing action.
- Verified component rendering with staff chat enabled and disabled, profile-click drawer closure/navigation to the selected customer's existing page, and TypeScript checks.

### Local review access (RV1–RV2)

- Added a development-only `NEXT_PUBLIC_LOCAL_REVIEW` option to `frontend/src/app/client-login/page.tsx` and `frontend/.env.example`. Enabled it in the ignored local environment so the review login opens directly in email/password mode and hides phone-OTP choices. Production ignores the flag; existing server OTP, onboarding and authorization behavior is unchanged.
- Added `scripts/local-review.cjs` to create/reset dedicated synthetic admin/client accounts only against the exact isolated local development database. Both accounts use password login with onboarding/OTP requirements cleared, and prior review-account sessions are revoked on reseeding. The client has approved KYC, a synthetic wallet and a test trading account; no external delivery or financial operation is performed.
- Documented repeatable setup in `README.md`; credentials are saved in ignored, mode-0600 `.local/local-review-accounts.json`. Verified both password logins issue normal sessions without OTP/onboarding, client access to staff APIs returns 403, production invocation of the seeder is refused, the review flag is inactive in production, and TypeScript passes. Exercised the running password-only client form.

### Staff surfaces and redesign verification (BR5)

- Applied shared branding to dashboard/sidebar/customer management, notification popovers, drawers, command palette, Academy editing and embedded chat. Added `hooks/useModalFocus.ts` for keyboard containment, nested-overlay handling, scroll locking and focus restoration in existing staff overlays.
- Made client/audit rows keyboard operable, contained wide client/social/audit grids in labelled horizontal scroll regions, preserved density controls, and constrained mobile notification popovers to the viewport. Replaced the guest-chat honeypot's far-offscreen RTL placement with visually hidden styling while retaining the field and its existing protection.
- Completed 328 both-theme layout checks across the four target widths, plus interaction checks for navigation/KYC gating, preferences, overlays and mobile popovers. TypeScript, the optimized production build and all 22 existing authentication regressions passed. Core homepage/login assets also passed a browser smoke test with external origins denied by CSP; the font/license and wordmark are local.
- Added `docs/ui-verification.md` with coverage and practical limits. All preview records/accounts are synthetic local data; no production deployment, live delivery or financial transaction occurred. Temporary QA listeners were stopped; the normal local preview remains available.

### Grouped portal navigation (BR2)

- Replaced `components/Header.tsx` with segmented website-style public/client navigation, account disclosures and a grouped mobile dialog. Clients can reach overview, accounts/trading, wallet, support and Academy; profile/KYC/security/preferences/logout live in the account menu. Existing URLs, anchors and external destinations are retained. Unverified clients see the KYC status action in financial groups.
- Removed the former client bottom navigation. Added keyboard skip navigation, explicit disclosure focus restoration, mobile dialog Tab wrapping, Escape handling, route-change dismissal, resize cleanup and body scroll restoration. Existing staff sidebar groups are preserved.
- Kept valid sessions during temporary header/home account-load failures (including 429/network failures), displaying retry states instead of clearing the token or showing registration as if logged out. Actual invalid-session handling remains in `lib/api.ts`.
- Verified anonymous, verified-client and unverified-client navigation, grouped financial destinations, missing-KYC shortcuts, mobile reverse/forward Tab wrapping and Escape focus restoration. Theme and density preferences keep their existing storage keys.

### Public and authentication presentation (BR3)

- Reworked the public entry page with website-style typography, a restrained dot pattern, a bordered registration panel and numbered steps. Kept the emergency-portal explanation, connection guide and contact destinations intact.
- Standardized compact standalone client/staff login and recovery cards, OTP labels, KYC headings, Academy filters/cards and content typography. Rich-text content now follows `data-theme` in articles and TipTap rather than an inactive `dark:` variant; search/filter behavior is unchanged.
- Verified the public registration/login/recovery/reset form states and support hub at all four target widths in both themes (56 checks). Verified article, category, tag, glossary list/detail and KYC layouts alongside the client-route matrix; all checks passed without document-level overflow.

### Client workspace presentation (BR4)

- Applied shared page headings, semantic colors, flat panels, controls and status treatments across client overview, account sections, wallet deposit/withdrawal, social trading, support hub, tickets and chat. Account layout now identifies the current section instead of presenting every section as a personal profile; profile/security/KYC keep their secondary navigation while wallet and subscription statistics use the main grouped navigation.
- Made the wallet's mixed-direction address display explicit and adjusted the chat surface to the viewport. Preserved balances, methods, confirmation steps, payloads and existing URLs/query strings.
- Verified all 15 client routes in both themes at 360/768/1280/1920px (120 layout checks), with one addressable main region and no document-level horizontal overflow. Used isolated synthetic local accounts and balances; no financial transactions were submitted.

### Roco brand foundation (BR1, UI9)

- Replaced the portal palette and decorative glow styles in `frontend/src/app/globals.css` with the website's charcoal/lime system, accessible light-theme text colors, distinct semantic status colors, flat surfaces, consistent controls, and short reduced-motion-aware transitions.
- Added the real scalable wordmark (`components/BrandMark.tsx`) and local variable Vazirmatn plus its SIL OFL license. Updated `app/layout.tsx`, Tailwind font aliases, generated icon colors, and semantic color usage across frontend pages/components, including Academy editor states that previously depended on an unused `dark:` theme selector.
- Documented typography, tokens, component conventions, responsive navigation and offline asset rules in `docs/design-tokens.md`. Verified the running homepage at desktop and 360px widths in both themes, local font requests, visible keyboard focus, and TypeScript checks.

### Authentication regression coverage (AV4)

- Added `backend/test/auth.test.js` and the `backend/package.json` test command using Node's built-in test runner and existing packages. Integration tests require an explicitly selected local `_test` database, use synthetic accounts, and replace external SMS/email delivery and ancillary notifications/audit output with test doubles.
- All 22 tests passed: atomic shared counters, shared-network isolation, independent operation budgets, exact/case-normalized email lookup, Persian digits, field types, OTP exhaustion/replay/expiry, onboarding stages and implicit-send limits, concurrent reset/mobile changes, admin and self-service session revocation, and KYC validation/resubmission/upload cleanup. Frontend API tests distinguish invalid credentials from invalid sessions, preserving valid sessions when the current password is wrong while retaining real 401 expiry redirects and 429 retry timing.
- Verified the running local login/recovery/KYC pages, staff login, authenticated session and dashboard APIs, database health, TypeScript checks, and an optimized production frontend build in an isolated output directory. Updated `README.md` with rate policies, test prerequisites, migration/revocation behavior, proxy configuration, and delivery requirements. No production deployment or live provider delivery was performed.

### One-time codes and session revocation (AV3)

- Added `backend/src/lib/otp.js` to generate cryptographically random codes, serialize issuance/verification per user, persist a five-wrong-guess budget, and consume each code once in a database transaction. Updated normal login, imported-client onboarding, and mobile-change flows in both authentication/user controllers. Implicit onboarding sends also obey per-user and aggregate IP budgets.
- Made password reset consumption and credential updates atomic in `controllers/passwordResetController.js`, `controllers/userController.js`, and `controllers/kycController.js`. Resetting a password invalidates outstanding reset/OTP tokens. KYC resubmission now saves the validated profile/credentials along with the new documents, and post-commit notification failures do not remove saved images or report a failed mutation.
- Added `lib/sessions.js` and the `users.session_version` model/migration field. HTTP middleware and Socket.IO handshakes enforce it; password resets and credential changes revoke previous tokens and disconnect old sockets. New credentials return a fresh token, including KYC submissions. Existing versionless JWTs remain compatible until a credential/role change. Frontend KYC preserves the initiating session while replacing its token.
- Updated SMS/email helpers with bounded timeouts, explicit no-auto-retry policies, accepted-delivery checks, production configuration failures, and outcome-only logs. OTP codes, reset URLs, recipients, and message bodies are no longer logged by these helpers. Failed deliveries invalidate the issued secret.
- Verified single-success concurrent OTP/reset/mobile-change requests, per-code exhaustion across IPs, expired-code/token rejection, HTTP/socket revocation, legacy-token revocation after admin edits, successful onboarding, KYC resubmission, and notification-failure behavior. The new migration passed local legacy upgrade, explicit rollback/re-upgrade, and idempotence checks in a separate test database.

### Authentication limits and input validation (AV1–AV2)

- Replaced the shared five-request authentication bucket in `backend/src/middleware/rateLimiter.js` and `routes/auth.js` with independent password, registration, OTP, onboarding, recovery, and reset limits. Password failures are counted per normalized account and per IP; successful requests and malformed inputs do not consume those failure budgets. `lib/authRateLimitStore.js`, the `AuthRateLimit` model, and migration `202610191200-authentication-security.js` persist atomic, keyed-hash counters across API instances without storing raw account/IP identifiers.
- Added explicit `TRUST_PROXY` configuration in `backend/src/server.js` and the environment template; development defaults to direct access while production retains its existing one-hop default until explicitly configured. Authentication 429 responses include actual retry timing; CORS and `frontend/src/lib/api.ts` expose it to the forms. General API throttles now pass through request logging.
- Added typed normalization and validation in backend `lib/validation.js`, `middleware/validate.js`, and `middleware/validateKyc.js`. Login and recovery use exact case-insensitive email comparison; registration and OTP accept Persian/Arabic digits; malformed values return 400 rather than 500. New passwords have consistent eight-character/72-byte limits without preventing legacy imported passwords from logging in.
- Updated frontend registration, staff/client login, account settings, KYC, recovery/reset pages, and `lib/validate.ts` to match those rules, reject repeated-digit national IDs, normalize submitted values, and prevent duplicate in-flight OTP submissions. KYC routes now enforce client role, valid identity fields, all three real images, and allowed submission states; file validation rejects MIME/content mismatches and cleans rejected local uploads.
- Verified the changes with local route/database regression checks, including shared-network users, successful logins, cross-IP account failures, separate recovery budgets, wildcard email rejection, Persian-digit registration, invalid field types, and complete KYC submissions. TypeScript checks passed.

### Local development setup

- Added `backend/.env.example` and `frontend/.env.example` with local API, CORS, site, database, and disabled integration settings so the documented environment templates actually exist.
- Added `scripts/dev.sh` to start the API/frontend on ports 4000/3002, reject non-local backend configuration, and clean up both process groups on exit. Added `scripts/dev-db.sh` to start, stop, and inspect the project-owned PostgreSQL cluster on port 55434 without changing the system database or other projects.
- Added optional `HOST` binding in `backend/src/server.js` so the local API can listen only on loopback while retaining the existing default when unset.
- Updated `.gitignore` to exclude `.local/` database state and generated login credentials; expanded `README.md` with the configured local workflow, environment precedence, dependency installation, and manual setup instructions.
- Provisioned ignored local environment files with generated database/JWT secrets and an isolated development database/admin account. Verified health, login, CORS, dashboard/academy routes, authenticated Socket.IO, clean app shutdown, and database restart persistence. Production services and credentials were not used.

## [Unreleased] - 2026-07-16

### WordPress guest live chat

**Backend**

- Added isolated guest-chat identities and expiring random sessions so public website visitors can enter the existing support queue without becoming or impersonating portal users.
- Added self-hosted abuse controls for restricted-network operation: strict start/read limits, honeypot and completion-time checks, origin allowlisting, message throttling, and validated contact fields.
- Extended existing support chat assignment, transfer, close, history, notifications, and real-time delivery to safely support both authenticated clients and website guests.
- Hardened the guest-chat migration for legacy production schemas by safely relaxing client/sender foreign keys for isolated guest rows and providing a reversible cleanup path.
- Added private guest-chat image/PDF attachments with 5 MB limits, magic-byte validation, randomized filenames stored outside the public uploads tree, authenticated downloads, and automatic expiry.
- Added configurable daily guest-data retention: 180-day closed-conversation deletion, 30-day attachment deletion, and 7-day cleanup for empty abandoned sessions by default.

**Frontend**

- Added a responsive embeddable guest-chat page and a dependency-free WordPress loader with a floating support button.
- Added guest contact details, clear guest labeling, and safe portal-email match indicators to the support queue while preserving direct customer access controls.
- Completed the widget experience with minimized unread badges, iframe visibility coordination, live staff availability and queue messaging, two-way typing indicators, reconnect-safe acknowledged sending with retry feedback, session recovery, and a guest-controlled end-conversation flow.
- Added a fixed `+98` mobile prefix to the guest start form and canonical Iranian-number normalization before guest contact details are stored.
- Added a dedicated pending-guest count, persistent in-app queue notifications, stronger sound/browser alerts for staff, and an explicit browser-notification permission control in the support chat panel.
- Replaced the website chat pill with a fixed circular phosphor chat icon, hover label, close-state icon, and preserved unread-message badge.

### Internal staff chat

> The staff-chat section is currently disabled and displayed as an inaccessible upcoming feature. Its API and Socket.IO entry points remain closed unless explicitly enabled in a future release.

**Backend**

- Added isolated staff-chat room, message, and per-user read-tracking models with a reversible migration and a seeded shared operations room.
- Kept staff conversations structurally separate from client live-chat tables so client room permissions and APIs cannot expose internal messages.
- Added staff-only room, history, message, read-state, and unread-count APIs plus isolated Socket.IO room membership and real-time message/unread events.
- Extended staff messages with reply references, edit timestamps, and validated structured context snapshots for safely sharing customers, tickets, tasks, and account requests.
- Added real-time multi-connection staff presence and room-scoped typing events without exposing staff state to client sockets.

**Frontend**

- Added a responsive staff-chat workspace to the dashboard with a shared operations room, sender identity, persistent history, real-time delivery, unread badges, connection state, mobile room/conversation navigation, and keyboard-friendly message composition.
- Added message replies, sender-only editing with an edited marker, room search, `@username` suggestions and mentions, live typing feedback, multi-device online indicators, and opt-in browser notifications for new messages while the dashboard is hidden.
- Added validated customer, ticket, internal-note, and account-request cards to staff messages, with sharing actions directly in each relevant support view and navigation from every card back to its source record.

### Main-platform client accounts

**Backend**

- Added a separate `client_accounts` data model and reversible migration so one portal user can hold multiple main-platform account types without changing legacy profile or user records.
- Enforced one account per canonical account type for each user and recorded account status, source, original imported type, batch, and import timestamp for auditing and future portal account-opening flows.
- Added a dry-run-first, create-only Excel importer using `Email in Trading Platform` and `Account Type`. It accepts only the 10 approved account types, skips unmatched users, reports duplicate/existing rows, masks emails in reports, and requires an exact database-name confirmation before applying.
- Added authenticated account-list access for clients and included the same safe account summary in staff customer-profile responses.

**Frontend**

- Added a dedicated account-type section to the client profile, showing every imported main-platform account and its status without replacing the legacy Roco account-number field.
- Added the same account list and count to the staff customer drawer and full customer profile.

### Client navbar wallet widget

**Frontend**

- Restored the desktop wallet balance widget for authenticated clients, including its existing platform/social balance breakdown and deposit/withdraw shortcuts.
- Kept wallet balances and financial shortcuts off the client homepage so the dashboard remains focused on account continuity and support.

### Client account shortcut

**Frontend**

- Added a `View accounts` quick-action card beside Social Trading on the approved-client homepage.
- Linked the action directly to the trading-account section of the client profile.

### Client account-opening requests

**Backend**

- Added a reversible link between portal-created client accounts and their support tickets.
- Account requests create a pending account and linked ticket atomically, preserving the unique user/account-type rule.
- Added authenticated client request and staff status endpoints. Support can mark requests pending, active, or rejected; a final decision resolves the linked ticket and notifies the client.

**Frontend**

- Added an account-opening form to the client profile with the 10 supported types; types already held or requested are removed from the choices.
- New requests appear immediately as pending and explain that support review happens through the ticket workflow.
- Added support controls to the customer drawer and full profile for approving, rejecting, or returning portal account requests to pending, with a direct link to the associated ticket.
- Refined responsive behavior for account cards and request controls: the support drawer now uses a single-column account layout, long account names wrap safely, mobile headings stack cleanly, and status actions require confirmation.
- Corrected active-status coloring, made linked-ticket shortcuts open the exact request, and aligned the client form with the approved-KYC backend requirement.
- Added explicit account-list loading and error states so a failed API request cannot be mistaken for an empty account list or expose invalid duplicate choices.
- Added audited support controls for disabling and reactivating accounts imported from the main-platform file. Imported accounts are restricted to active/disabled states and cannot be moved into portal-request statuses.
- Replaced native browser confirmation dialogs with a responsive branded confirmation toast for every account-status action, including clear account/action context, cancel/confirm controls, Escape handling, and progress feedback.

### Portal palette refresh

**Frontend**

- Reworked the global dark and light design tokens around the new phosphor green (`#CCFF00`) and deep navy (`#070F34`) brand palette.
- Applied neon cyan (`#48FDFE`), green (`#82D305`), and red (`#F20202`) to semantic states while preserving readable foreground contrast and restrained light-theme variants.
- Updated browser theme colors to match the refreshed portal backgrounds.
- Refined the trial palette to match the public design prototype: neutral near-black `#0A0F1A` backgrounds, charcoal surfaces, cool gray text and borders, violet-navy light-theme typography, and phosphor green actions.

### Client dashboard overview

**Frontend**

- Rebuilt the authenticated homepage as an operational account overview with KYC attention states, combined and per-product balances, social-account count, open-ticket count, and unread-notification visibility.
- Added a clearer quick-action hierarchy for deposits, withdrawals, live chat, and tickets, replacing the previous emoji link grid with consistent interface icons.
- Added direct account-security and emergency-connection destinations, responsive dashboard cards, and graceful partial-data handling when a secondary overview endpoint is unavailable.
- Changed `/account` to return clients to the account overview instead of silently prioritizing the social-trading section.
- Refocused the overview on the portal's continuity and support role by removing homepage balances, wallet API requests, and deposit/withdraw shortcuts; restored social trading as the prominent approved-client action alongside chat and tickets.

### Wallet transaction flow

**Frontend**

- Reorganized deposit and withdrawal pages into a visible three-stage hierarchy: account selection, method selection, and transaction details/review.
- Replaced ambiguous source/method chips with responsive choice cards that explain each destination and payment route, including balances on withdrawal sources.
- Changed crypto deposits to show one selected network at a time, with a prominent wrong-network warning, focused QR code, address, and copy action.
- Added positive and available-balance validation plus a final withdrawal summary covering source, amount, network, and locked destination before opening the support ticket.
- Added a comparable review step to exchange-based deposit and withdrawal requests so users can verify operation, account, and amount before continuing.

### Login and emergency onboarding clarity

**Frontend**

- Added a prominent existing-main-platform-client entry path that directs transferred clients to email login without changing the underlying authentication routes.
- Added a three-stage emergency security indicator for login, SMS verification, and account hardening, with clearer explanations of why OTP and temporary-password replacement are required.
- Improved the unavailable-phone support panel with accurately labelled external chat and email actions.
- Added live completion feedback for surname, password length, temporary-password replacement, and password confirmation, plus appropriate browser autocomplete hints for login and replacement credentials.

### Navigation and information architecture

**Frontend**

- Made the primary header role-aware: clients now see overview, social trading, support, and academy; staff see their dashboard; unauthenticated visitors retain the public links.
- Removed the wallet balance widget from primary desktop navigation so financial tools remain secondary to the portal's continuity and support purpose.
- Expanded the client account menu with direct profile and security destinations and simplified the account tabs around personal information, KYC, social-account details, and settings.
- Added a persistent mobile client navigation bar for home, social trading, live chat, tickets, and account, with active-route states and safe-area spacing.
- Reorganized the mobile drawer around the same role-aware destinations and added direct profile/settings actions.

### Client support experience

**Frontend**

- Added a unified support hub that explains when to use live chat versus a tracked ticket and includes a security reminder not to disclose passwords or OTP codes.
- Changed ticket history into the default ticket experience and moved creation behind an explicit action, while preserving prefilled financial/support ticket links.
- Added focused mobile ticket navigation: selecting a ticket opens its thread, with a clear return-to-list action instead of stacking list, form, and conversation vertically.
- Improved empty and closed ticket states and made closed-ticket follow-up open a fresh request form.
- Added visible live-chat connecting, connected, disconnected, and reconnecting states; message sending is disabled until the socket is ready.
- Removed the nonfunctional client-side close-chat action, clarified queue expectations and closed-chat behavior, and improved the mobile composer layout.

### Staff operations overview

**Frontend**

- Added a staff operations overview as the default dashboard destination, using existing aggregate APIs to surface pending KYC, open tickets, waiting chats, and unread internal-task updates.
- Added an aggregate attention indicator, today/total client metrics, and direct queue and quick-access actions without changing staff permissions or workflow endpoints.
- Added the operations overview to desktop and mobile staff navigation and included it in keyboard tab shortcuts.
- Kept the dashboard URL synchronized with the selected workspace tab so reloads and shared internal links retain context while the overview remains the clean default URL.

### Accessibility and visual consistency

**Frontend**

- Added a consistent high-contrast keyboard focus treatment across links, buttons, and form controls and increased compact control touch targets on mobile.
- Added a global reduced-motion fallback that suppresses decorative animation and transitions when requested by the operating system.
- Replaced blank authentication and data-loading screens with labelled loading states on the portal home, wallet transaction routes, social trading, and staff dashboard.
- Added assertive error announcements to login, chat, and tickets plus polite live-chat connection announcements for assistive technologies.
- Replaced the remaining client-facing email emoji with the shared icon system and removed an obsolete wallet emoji fragment.
- Updated the staff dashboard Changelog tab with the emergency onboarding and complete portal UI improvement rollout.

### Emergency client migration — schema foundation

**Backend**

- Added a reversible Umzug migration for emergency-imported client onboarding.
- Added `users.external_client_id` as a nullable, unique identifier for the main platform's spreadsheet `ID`, without changing the portal's internal UUID relationships.
- Added opt-in onboarding flags (`must_verify_login_otp` and `must_change_password`) with `false` defaults so existing users retain their current authentication behavior.
- Added import provenance fields (`emergency_imported_at` and `emergency_import_batch_id`) plus an index for batch-level reconciliation.
- Extended OTP records with an optional user association, purpose, attempt counter, and lookup index so emergency-login codes can be isolated from registration and credential-change codes.
- Updated Sequelize models and associations to match the migration. No import or authentication behavior is enabled by this schema-only step.

### Emergency client migration — restricted backend onboarding

**Backend**

- Email/password login now detects emergency-imported accounts and returns a short-lived, stage-scoped onboarding token instead of a normal portal JWT.
- Added purpose-bound emergency OTP resend and verification endpoints with expiry handling, a five-attempt ceiling, single-use consumption, masked mobile hints, and non-production OTP reveal support.
- Added the forced-password completion endpoint: OTP must be complete, the new password must contain at least eight characters and differ from the temporary password, and only successful completion produces a normal JWT.
- Normal REST authentication and Socket.IO now reject onboarding-scoped tokens and users whose emergency OTP/password requirements remain active, preventing direct API or live-chat bypasses.
- Existing registration and phone-login paths reject emergency accounts and require their email/temporary-password flow; the legacy OTP verifier now accepts only registration/login-purpose codes.
- Bound mobile-change OTPs to the requesting user and the `mobile_change` purpose, preventing OTP reuse across authentication and credential-change flows.
- Added audit events for emergency OTP verification and onboarding completion. Existing users retain the prior login behavior because their onboarding flags default to `false`.

### Emergency client migration — client onboarding UI

**Frontend**

- Extended the existing Persian/RTL client login page to detect the backend's emergency-onboarding response and enter a dedicated security flow instead of storing a restricted token as a normal session.
- Added the emergency OTP screen with masked mobile display, six-digit auto-submit, resend cooldown, loading/error states, and development-only code visibility when returned by the API.
- Added the forced-password screen with confirmation, an eight-character minimum, temporary-password guidance, and normal session creation only after successful backend completion.
- Restricted onboarding state is stored separately in `sessionStorage`, survives a page refresh, never enters the normal JWT slot, and can be explicitly cancelled and cleared.
- Added per-request authentication-token support to the shared API helper so onboarding endpoints use their restricted token without affecting normal sessions.
- Fixed the existing phone-login OTP auto-submit race by submitting the newly typed sixth digit directly instead of reading stale React state.
- Added optional `autoFocus` support to the shared password input for the forced-password step.

### Emergency client migration — dry-run-first Excel importer

**Backend**

- Added `npm run import:emergency-clients` and ExcelJS workbook support for a one-time, CLI-only migration; no spreadsheet upload surface was added to the portal.
- The importer reads only the first worksheet and requires `ID`, `Email`, `Phone Number`, `KYC Status`, and `Name` headers. Only exact normalized `Approved` rows proceed.
- Added deterministic normalization: lowercase emails, text-preserved external IDs, first-word/rest name splitting, and a strict Iranian source-phone requirement (`+98 9xxxxxxxxx`) converted to the portal's `09xxxxxxxxx` format.
- Dry-run is the default. It validates rows, detects duplicate identifiers within the workbook, checks all existing users case-insensitively by email and exactly by mobile/external ID, and performs no writes.
- Apply mode requires `--apply`, a batch ID, an exact database-name confirmation, and `EMERGENCY_IMPORT_PASSWORD`; eligible accounts are created in bounded transactions with approved KYC and both onboarding requirements enabled.
- Existing identifier matches and cross-user matches are always skipped and logged, never updated. Batch write failures roll back the entire affected batch and are reported.
- Added masked JSON and CSV reports with workbook SHA-256, sheet, database, batch, mode, row classification, and summary counts. Reports are written with restrictive permissions and ignored by Git.
- Added an import-batch audit summary without passwords, hashes, OTPs, or unmasked contact details.

### Local development isolation

- Added a root, Git-ignored Docker development environment targeting a dedicated `roco_kyc_dev` PostgreSQL database on the Compose network.
- Added PostgreSQL health checks and delayed backend startup until the local database is ready.
- Explicitly set development runtime values for the frontend and backend containers.
- Explicitly blanked SMS, S3, and SMTP configuration in the backend container so production-derived package `.env` files cannot send real OTPs, upload to production storage, or send production email during local testing.
- Made the emergency-onboarding migration recognize equivalent indexes created by development `sync({ alter: true })`, avoiding redundant unique and OTP lookup indexes when the migration history is baselined afterward.
- Ignored backend import test-data directories so client export workbooks containing personal data cannot be accidentally committed.
- Added aggregate row-rejection reason counts to the importer's terminal summary so dry-runs can be reviewed without opening permission-restricted row-level reports.
- Relaxed emergency-import name handling after profiling the source export: any nonblank name is accepted, multi-word names are split first-word/rest, and single-word names use an empty non-null surname instead of being rejected or assigned a fabricated surname.
- Kept Iranian mobile validation strict after aggregate profiling showed all 437 alternate `+98` values still had an invalid mobile prefix or length after separator removal.
- Added mandatory last-name completion to the imported-client forced-password stage. The backend validates and saves a minimum two-character surname before issuing a normal JWT, and the Persian/RTL onboarding form collects it alongside the new password.
- Added a prominent OTP-stage notice for clients who no longer control their registered phone, with working pre-login actions for live Bale support chat and an email-based phone-change support request. Internal portal chat/tickets remain protected until onboarding is complete.
- Removed the deprecated TypeScript `baseUrl` option while retaining the directory-relative `@/*` path mapping, resolving the TypeScript 6 editor diagnostic without suppressing deprecation warnings.
- Surfaced imported main-platform client IDs in the support customer list, quick customer drawer, and full customer profile, and added external-ID matching to support customer search.
- Removed obsolete `userRole` and `right` props from chat and wallet `SiteHeader` call sites after the header became self-contained, restoring a clean frontend production type-check and build.

## [Unreleased] - 2026-06-09

### Live activity — bug fixes and real-time hardening

**Frontend**

- **Shared socket connection** (`lib/socket-context.tsx` new). `SocketProvider` creates a single Socket.IO connection per session and exposes it via `useSocket()`. The dashboard page now wraps its content with `SocketProvider`; `NotificationBell` and `AssignmentPopup` consume the shared socket instead of each opening their own, reducing peak connection count from 4 to 1 on the dashboard page. Both components fall back to creating a local socket when rendered outside the provider (e.g. client-facing header).
- **Offline indicator** (`dashboard/page.tsx`). A banner appears at the top of the dashboard whenever the socket disconnects after a successful connection. It disappears automatically on reconnect. Does not flash on initial page load.
- **Scoped `panel:refresh` events** (`dashboard/page.tsx`). The `dashboard:update` socket payload carries a `type` field (e.g. `'kyc'`, `'ticket'`, `'chat'`). The page now forwards that type as the `panel:refresh` event detail instead of always broadcasting `'all'`, so only the affected panel re-fetches.
- **`AuditPanel` now auto-refreshes** (`AuditPanel.tsx`). Added a `panel:refresh` listener — the audit log was the only panel that did not react to live updates.
- **`timeAgo` stays current** (`NotificationBell.tsx`). A 60-second interval triggers a re-render so relative timestamps ("همین الان", "۳ دقیقه پیش") tick forward without requiring user interaction.
- **Tab navigation race condition fixed** (`NotificationBell.tsx`, `AssignmentPopup.tsx`). Replaced the `setTimeout(100ms)` + `switch-tab` dispatch with `router.push('/dashboard?tab=<t>')` (URL-based, reliable across page navigations) plus an immediate synchronous `switch-tab` dispatch for in-page switches. No more 100ms race window.
- **Stale comment removed** (`dashboard/customer/[id]/page.tsx` line 435).

**Backend**

- **`dashboard:update` scoped to staff** (all `controllers/*.js`). Changed `io.emit('dashboard:update', ...)` → `io.to('staff').emit(...)` in `kycController`, `ticketController`, `chatController`, `walletController`, `userController`, `providerController`, `socialTradingController` (18 call sites). Client sockets no longer receive internal dashboard broadcast events.

## [Unreleased] - 2026-05-19

### Favicon fix — replace wordmark with dynamic square mark

Two issues with the prior favicon attempt:

1. **Manual `icons:` field in `layout.tsx` broke auto-discovery.** Files
   under `app/icon.*` are served by Next.js at a hashed route, not at the
   literal `/icon.svg` path. Declaring `icons: { icon: '/icon.svg' }`
   pointed the browser at a 404. Removed the manual block so Next
   auto-injects the correct `<link>` tags.
2. **Wordmark logo was the wrong asset.** `logo.svg` has a ~2.3:1
   aspect ratio; browsers squashed it down to an illegible strip in
   tabs. Replaced the static `app/icon.svg` + `app/apple-icon.png`
   files with **dynamic** `app/icon.tsx` + `app/apple-icon.tsx`
   routes that render a square "R" mark on the dark brand background
   (`#0a0a0b` / `#d4f56a`) at 32×32 and 180×180 respectively, via
   `next/og`'s `ImageResponse`. No new asset required; renders
   cleanly at every favicon size and as the iOS home-screen icon.

### README rewrite

- **`README.md` reset to current reality.** The previous README still
  described a 6-model app with three dashboard tabs, Vazirmatn fonts,
  MongoDB migration history, and a "Production Notes" todo list of
  things that have long since shipped (migrations, rate limiting).
  Rewrote from the ground up:
  - Feature list grouped by client / support / platform, reflecting
    everything actually shipped (KYC, account area, tickets, chat,
    wallet, social trading, academy, internal notes, dashboards,
    notifications, CSP, audit, magic-byte sniff, etc.).
  - Stack section updated (Estedad font, TipTap, lucide-react,
    sanitize-html, umzug, pino, S3, Hamkaran SMS).
  - Project structure tree regenerated from actual `app/` +
    `controllers/` + `models/` layouts.
  - Models table (21 models, grouped by domain).
  - Env-var table per side with required/optional markings.
  - Security section enumerating the hardening that's in place.
  - Production checklist (CLIENT_ORIGIN, NEXT_PUBLIC_API_URL,
    SEC1 scrub, etc.).

### Pre-deploy hardening + metadata polish

- **Posts-add-featured migration made idempotent.** On a fresh prod DB,
  `sequelize.sync({alter:false})` runs before migrations and creates
  `posts` already including the `featured` column from the model
  definition, which would make the subsequent `addColumn` fail and
  abort boot. Migration now checks `describeTable` + `showIndex`
  before attempting either operation. `down` swallows missing-object
  errors too. (`backend/migrations/202605181400-posts-add-featured.js`.)
- **`fileUrl()` scheme check tightened.** `frontend/src/lib/api.ts`
  was matching any string starting with `http`, so e.g. `httpfoo`
  would have passed through unprefixed. Now checks for `http://` /
  `https://` explicitly.
- **`notificationController.list` limit/offset coercion.** Sent
  `?limit=abc` previously yielded `Math.min(NaN, 200)` → NaN → query
  error. Clamped to `[1, 200]` for limit and `[0, 10000]` for offset,
  matching the pattern in `postController`/`taskController`.
- **UUID guard on post admin routes.** `backend/src/routes/posts.js`
  now rejects non-UUID `:id` with 404 before reaching the controller,
  so stray hits like `GET /api/posts/uploads/image` no longer 500
  inside Sequelize.
- **CSP enabled on both tiers.**
  - Backend (`backend/src/server.js`): replaced
    `helmet({ contentSecurityPolicy: false })` with a restrictive
    policy scoped to the API's own responses (`default-src 'none'`
    + tight allowances for img/media/connect).
  - Frontend (`frontend/next.config.js`): added per-response headers
    including a Next.js-compatible CSP (allows YouTube/Aparat
    iframes for academy embeds, the API origin for XHR + websockets,
    inline scripts/styles required by Next 14 without nonces),
    plus `Referrer-Policy`, `X-Content-Type-Options`,
    `X-Frame-Options`, and `Permissions-Policy`.

### Metadata + favicon

- **Favicon + apple-touch-icon wired.** `frontend/src/app/icon.svg`
  and `frontend/src/app/apple-icon.png` added (sourced from the
  existing public/logo files); Next.js App Router auto-discovers
  both. Resolves the 404 every browser was making on `/favicon.ico`.
- **Root metadata extended in `frontend/src/app/layout.tsx`.** Added
  `title.template` (so per-page titles read `«<page> | روکو بروکر»`),
  `applicationName`, default `openGraph` + `twitter` cards pointing
  at `/logo.png`, explicit `icons` declarations, and
  `formatDetection` (disables iOS auto-linking of phone/email/address
  in body copy). Per-page metadata on academy pages now composes
  cleanly with the template.
- **`viewport.themeColor`** added (light/dark) — was previously
  unset, so mobile browser chrome defaulted to white in both modes.

### Removed legacy provider bootstrap

- **`bootstrapProviders()` removed.** The function in
  `backend/src/models/index.js` auto-recreated the «آقای حیاتی»
  provider on every server boot via `findOrCreate`, so any manual
  delete from the dashboard was undone on the next deploy. The
  backfill `UPDATE` of `provider_id` and the `DROP COLUMN` /
  `DROP TYPE` / `DROP INDEX` calls inside it were one-time AM1
  cleanup that has long since run on prod, so the whole function
  is now dead weight. Removed the function and its call in
  `backend/src/server.js` (plus the import + the
  «Providers bootstrapped» log line). Providers are now fully
  managed via the dashboard.

## [Unreleased] - 2026-05-18

### UI upgrade bundle: UI5–UI8 (Tier 2 visual polish)

Four Tier-2 items from `pending-work.md`'s "UI/visual upgrades"
section. All purely frontend.

- **UI5 — adopt `lucide-react` as the single icon set.**
  Replaced bespoke hand-rolled SVGs in `dashboard/Sidebar.tsx`
  (10 nav icons) and `MuteToggle.tsx` (Volume2/VolumeX), the
  hand-rolled bell in `NotificationBell.tsx` (Bell + per-type
  MessageSquare/Ticket/ClipboardList/TrendingUp), and the emoji
  glyphs in `AssignmentPopup.tsx` (ClipboardList/CheckCircle2/
  Ticket/MessageSquare/Bell + X close). Swapped 📎/✕ emoji used
  as chrome in `TicketsPanel.tsx`, `ThreadMsg.tsx`,
  `CustomerTasks.tsx`, `TasksPanel.tsx`, `CustomerDrawer.tsx`,
  and `app/ticket/page.tsx` for `Paperclip` / `X`. Emoji is kept
  intentionally in user-authored content (ticket bodies, etc.).
  - Added: `lucide-react@0.469.0`.
- **UI6 — avatar gradients + presence ring.**
  `Avatar.tsx` now derives a 2-stop `hsl` gradient from the same
  stable name hash (instead of a single flat hue) and adds an
  inset highlight for a subtle bevel. New optional `online?: boolean`
  prop renders a 2px `var(--success)` ring around the avatar.
  Backward-compatible: existing callsites unchanged.
- **UI7 — KYC form section progress.**
  `app/kyc/page.tsx` gained a sticky thin progress bar above the
  form (3 sections: identity, credentials, docs). Each section's
  "filled" state is derived live via `useMemo` from the form
  state, and the bar fills to `var(--accent)` until 3/3 at which
  point it flips to `var(--success)`. Sticky to the top of the
  scroll container; respects RTL.
- **UI8 — `.list-item` hover affordance.**
  `globals.css`: hover state now adds a 2px translateX nudge (in
  RTL that reads as "forward"), a 1px translateY lift, and a soft
  shadow. Active row gets the same nudge + a stronger shadow on
  top of the existing accent border. Honors
  `@media (prefers-reduced-motion: reduce)`.
- Touched: `frontend/src/components/Avatar.tsx`,
  `frontend/src/components/MuteToggle.tsx`,
  `frontend/src/components/NotificationBell.tsx`,
  `frontend/src/components/AssignmentPopup.tsx`,
  `frontend/src/components/CustomerDrawer.tsx`,
  `frontend/src/components/dashboard/Sidebar.tsx`,
  `frontend/src/components/dashboard/TicketsPanel.tsx`,
  `frontend/src/components/dashboard/ThreadMsg.tsx`,
  `frontend/src/components/dashboard/CustomerTasks.tsx`,
  `frontend/src/components/dashboard/TasksPanel.tsx`,
  `frontend/src/app/ticket/page.tsx`,
  `frontend/src/app/kyc/page.tsx`,
  `frontend/src/app/globals.css`,
  `frontend/package.json`.

### UI upgrade bundle: UI3 + UI4

Two more Tier-1 polish items, both small.

- **UI3 — density toggle reaches client pages.**
  `DensityToggle` writes `data-density` on `<html>`, so the
  `[data-density="compact"]` rules in `globals.css` already
  cover any `.list-item` / `.sheet-pad` on the client side —
  including `/ticket`. The only gap was discoverability: the
  toggle lived only in the staff dashboard's StaffMenu. Added
  it to the public `SiteHeader`'s `AccountMenu` settings row
  (next to `ThemeToggle` + `MuteToggle`) and the same row in the
  mobile drawer, so any logged-in user (client or staff) can
  toggle from anywhere on the site.
  - Touched: `frontend/src/components/Header.tsx`.
- **UI4 — Persian numeric formatting.**
  Two places already called `new Intl.NumberFormat('fa-IR')`
  inline (`Sidebar.tsx`'s `Badge`, `ClientsPanel.tsx`'s `fa`
  helper). Hoisted to a shared `lib/format.ts` exporting
  `formatNumber`, `formatDecimal(n, fractionDigits)`, and
  `formatCurrency(n, currency)`. Migrated both callers. Future
  panels (wallet balances, social-trading stats) can adopt
  without re-rolling the same `Intl` boilerplate.
  - Touched: `frontend/src/lib/format.ts` (new),
    `frontend/src/components/dashboard/Sidebar.tsx`,
    `frontend/src/components/dashboard/ClientsPanel.tsx`.

Frontend recompiled clean; verified `/`, `/academy`, `/ticket`,
`/dashboard` all return 200.

### UI upgrade bundle (kickoff): UI1 + UI2

Two foundational pieces that lift perceived quality across every
page on the product. Both are pure plumbing — they ship invisible
infrastructure today and get adopted incrementally.

- **UI1 — top-of-viewport API progress bar.** Thin 2px accent-color
  strip at `top: 0`, visible whenever any `api()` call is in
  flight; auto-fades when the counter returns to 0.
  - `frontend/src/lib/apiProgress.ts` — module-level inflight
    counter + pubsub. No React dependency in the lib.
  - `frontend/src/components/ApiProgress.tsx` — subscribes,
    renders a sliding-gradient stripe via styled-jsx keyframes.
  - `frontend/src/lib/api.ts` — wraps `fetch` in `begin()` /
    `end()` via try/finally so errors still decrement.
  - `frontend/src/app/layout.tsx` — mounted once on `<body>` so
    it appears on every route (public + dashboard + academy).
  - Verified in DOM: the `api-progress-bar` element renders on
    `/` and every other tested route.
- **UI2 — global toast region.** One root-mounted `<Toaster />`
  in the top-end (= top-left under RTL); a tiny pubsub `lib/toast.ts`
  exposes `toast.success/error/info`. Max stack 3, per-toast
  duration (default 4s, 5s for errors), manual dismiss `×`.
  - `frontend/src/lib/toast.ts` — pubsub + types
    (`ToastKind = 'success' | 'error' | 'info'`).
  - `frontend/src/components/Toaster.tsx` — kind-aware border
    (success = `--status-done`, error = `--danger`, info =
    `--status-active`), enter animation, `aria-live="polite"`.
  - Wired one real call site as proof-of-life:
    `app/client-login/page.tsx` — «جلسه شما منقضی شده است» is
    now a toast instead of inline alert, so it survives the
    user starting to type. Remaining alerts can be migrated
    page-by-page.
  - `frontend/src/app/layout.tsx` — mounted at the bottom of
    `<body>` so toasts overlay everything.

No required follow-ups. Tier-1 polish items UI3 (density on
client pages) and UI4 (`formatNumber`) remain in `pending-work.md`.

### Client-side UX bundle: CC1–CC8

A round of friction fixes on the client-facing pages (`/ticket`,
`/kyc`, `/client-login`) after a fresh audit. Frontend recompiled
clean, all three pages render 200.

- **CC1 — loading-vs-empty on `/ticket`.** Same misleading flash
  as the dashboard panels (SD9). Added a `loading` flag to the
  fetch path; reused `EmptyState` / `ListSkeleton` from the
  dashboard. «تیکتی ثبت نکرده‌اید» now only shows after a
  settled fetch.
- **CC2 — ticket reply as multiline textarea.** `app/ticket/page.tsx`
  — single-line `<input>` replaced with the same auto-resize
  textarea pattern the dashboard uses (`min-h: 42px`,
  `max-h: 200px`, `resize: none`, `Enter` to send, `Shift+Enter`
  for newline). Placeholder hints the shortcut.
- **CC3 — unread-reply indicator on client ticket cards.** Ported
  the `unreadTickets` Set + dot pattern from
  `dashboard/TicketsPanel.tsx`. On `ticket:updated` for a ticket
  the user doesn't have open, the card now shows a pending-color
  dot in the right edge of the row. Clicking the row clears the
  dot.
- **CC4 — image thumbnail previews in `<FileField>`.** The shared
  `components/Form.tsx` now renders a 48×48 thumbnail next to the
  filename when an image is picked, plus a small «حذف» link to
  swap. Wired `onClear` into `app/kyc/page.tsx` for all three
  ID-card slots. Adds a «حداکثر ۱۰ مگابایت» size hint when no
  file is picked yet. `URL.createObjectURL` blobs are revoked on
  unmount / file change to avoid leaks.
- **CC5 — `devCode` dead-state removal.** `app/client-login/page.tsx`
  had a `useState(devCode)` that was written but never read.
  Dropped.
- **CC6 — `dir="ltr"` on LTR-shaped inputs.** Email, mobile,
  national-ID, account-number, OTP — all now explicitly LTR so
  `0912…` displays in the expected order under the page's
  `dir="rtl"` root.
- **CC7 — Persian-digit normalization in validation.**
  `lib/validate.ts` now exports `toAscii(v)` which maps Persian
  (U+06F0–U+06F9) and Arabic-Indic (U+0660–U+0669) digits to
  ASCII. `isValidMobile` / `isValidNationalId` apply it before
  their regex. The KYC submit handler normalizes `nationalId`
  and `rocoAccountNumber` and submits the normalized values, so
  the backend stores ASCII regardless of what the user typed.
- **CC8 — KYC form autosave (bonus from the recommended bundle).**
  `app/kyc/page.tsx` — text fields (excluding `password` /
  `passwordConfirm`) are persisted to
  `localStorage['kyc:draft:<userId>']` on every change. On mount
  the draft is hydrated on top of the profile prefill (so a
  half-typed `nationalId` survives a refresh). Cleared once the
  submit/resubmit round-trip succeeds. Files aren't persisted
  (File objects don't serialize, and re-picking three photos is
  cheap compared to retyping a long address).
- **Bonus — OTP auto-submit (#4 from the original list).**
  `app/client-login/page.tsx` — typing the 6th digit now fires
  `verifyOtp()` automatically. Input also clamps non-digits and
  applies `toAscii` so Persian-digit pastes still work.

### Security audit cluster: SEC6–SEC12

Closing out the codebase audit findings from 2026-05-14.
Backend rebooted clean, frontend recompiled, both health
endpoints 200 after the changes.

- **SEC6 — frontend `.env` cleanup (🟡 medium).**
  Same kind of orphan-line garbage as `backend/.env`: a bare
  `https://nodejs-rocobroker.runflare.run/` URL on line 2 (no
  key, silently ignored by dotenv). File now contains only
  `NEXT_PUBLIC_API_URL=…`. Pairs with SEC8 — production deploy
  must still set the env var via the host, since this dev file
  isn't shipped.
- **SEC7 — atomic `markRead` (🟡 medium).**
  `backend/src/controllers/notificationController.js` — replaced
  `findOne` + `n.update` with a conditional
  `Notification.update({ readAt }, { where: { id, userId, readAt: null } })`.
  Double-clicks on a bell entry no longer race. Response payload
  is fetched after the update for back-compat with callers that
  read it.
- **SEC8 — refuse to ship prod with missing API URL (🟡 medium).**
  `frontend/src/lib/api.ts` — added a module-init throw when
  `NODE_ENV=production` and `NEXT_PUBLIC_API_URL` is unset. The
  `localhost:4000` fallback stays for dev. Without this, a
  misbuilt prod image would silently point at the user's own
  machine and every fetch would fail mysteriously.
- **SEC9 — tighten support chat-history scope (🟡 medium).**
  Policy decision: tighten (recorded in pending-work). `backend/src/controllers/chatController.js`
  — `history` now requires support to either own the room
  (`assignedToId === req.user.id`) or be reading a still-pending
  one. Admins remain unrestricted. Clients keep the existing
  self-only check.
- **SEC10 — clamp task list offset (🟢 low).**
  `backend/src/controllers/taskController.js` — `offset: +offset`
  → `Math.max(0, Math.min(+offset || 0, 10000))`. Stops `?offset=99999999`
  from triggering a full-table scan.
- **SEC11 — notify previous chat owner on transfer (🟢 low).**
  `backend/src/controllers/chatController.js` — `transfer` now
  emits an `assignment_chat_taken` notification to the prior
  `assignedToId` (skipped if there was none, if they're the new
  owner, or if they're the one initiating). Also records the
  `from` in the audit `details` payload. The new event type
  reuses the existing `AssignmentPopup` icon set
  (`assignment_chat_taken` falls through the `assignment_*`
  prefix on the client).
- **SEC12 — server-side filter for assignment notifications (🟢 low).**
  `backend/src/controllers/notificationController.js` — `list`
  accepts a new `?typePrefix=…` query, matched via
  `{ [Op.like]: 'assignment_%' }`. `frontend/src/components/AssignmentPopup.tsx`
  uses it on the replay-on-mount fetch. Reduces fetch size when
  the notifications table grows and avoids 20 unrelated rows
  being filtered client-side. Defensive `isAssignment` check
  retained.

Verification limits: SEC7 race is hard to live-trigger without
parallel clicks; semantics confirmed by reading the new
conditional update. SEC8 fires only on prod boot; dev container
unaffected. SEC9 verified by code path inspection — the new
guard sits before the `findAll`. SEC11 + SEC12 verified live: the
notifications endpoint accepts `?typePrefix=assignment_` and
returns the expected 401 for an unauthenticated curl (route
healthy, query parsed).

### Security audit cluster: SEC2–SEC5

Four findings from the 2026-05-14 codebase audit, all closed in
one pass. Backend rebooted cleanly after the changes (health
endpoint 200).

- **SEC2 — chat-close role gate (🔴 critical).**
  `backend/src/routes/chat.js:11` — `POST /api/chat/rooms/:id/close`
  was `auth` only, so any logged-in client could close any active
  chat. Added `requireRole('support','admin')` matching every
  other chat mutation on the same router.
- **SEC3 — KYC review concurrency guard (🟠 high).**
  `backend/src/controllers/kycController.js` — `review` was
  `findByPk` + `kyc.update(...)`, so two reviewers acting on the
  same row both wrote audit rows and both notified the client
  with conflicting outcomes. Replaced with a conditional
  `Kyc.update({ ... }, { where: { id, status: 'pending' },
  returning: true })`. The loser gets `affected=0` and a 409
  («این درخواست قبلاً بررسی شده»); a separate 404 path covers
  the "row doesn't exist" case.
- **SEC4 — refuse to boot with wildcard CORS in prod (🟠 high).**
  `backend/src/server.js` — added a boot-time guard that throws
  if `NODE_ENV=production` and `CLIENT_ORIGIN` is unset. Both the
  Express `cors()` middleware and the Socket.IO server fall back
  to `'*'` on a missing env, which would silently open
  authenticated websockets to any origin. Failing loud at boot is
  cheaper than discovering it from a security report.
- **SEC5 — audit KYC submit + resubmit (🟠 high).**
  `backend/src/controllers/kycController.js` — `submit` and
  `resubmit` both create a `Kyc` row but skipped `audit({...})`;
  only `review` audited. Added `kyc.submitted` and
  `kyc.resubmitted` audit rows with `actorId = req.user.id` and
  `details: { flow }` after each `Kyc.create`. Together with the
  existing `kyc.approved` / `kyc.rejected` entries, the audit log
  now has full lifecycle coverage of every KYC row.

Verification limits: SEC2 confirmed by code review (no client
token available to live-fire a 403). SEC3 race is hard to trigger
without two parallel admin sessions — semantics verified by
reading the new conditional update. SEC4 fires only on prod boot;
dev container is unaffected. SEC5 audit rows will appear on the
next `submit` / `resubmit` call.

### SD8 — density toggle on dashboard

Supports who work through a high-volume queue often want denser
rows so more items fit on screen at once. Added a comfortable /
compact toggle, persisted per-user, applied site-wide via a
CSS-only attribute switch.

- `frontend/src/components/DensityToggle.tsx` — new client
  component, mirrors `ThemeToggle`'s idiom: reads/writes
  `localStorage['dashboard:density']` and sets
  `data-density="comfortable|compact"` on `<html>`. Icon flips
  between three-line and five-line glyphs.
- `frontend/src/app/globals.css` — added scoped rules under
  `[data-density="compact"]`: `.list-item` padding `16/18` → `9/12`
  with radius `12 → 10`; `.sheet-pad` padding `28/40` → `18/24`.
  Comfortable mode is unchanged (existing rules win by default).
- `frontend/src/components/dashboard/StaffMenu.tsx` — toggle
  rendered next to `<ThemeToggle />` and `<MuteToggle />` in the
  settings row of the avatar dropdown.

Scope note: AuditPanel and ClientsPanel render their rows via
raw `grid p-4 border-b` Tailwind classes rather than `.list-item`,
so density doesn't reach them yet. Folding those into a shared
row class is the natural follow-up (and the prerequisite for SD7
keyboard nav).

### SD15 — hygiene cleanup on dashboard

Removed a stray `//ss` placeholder comment at
`frontend/src/app/dashboard/page.tsx:58`. The other two items
queued under SD15 turned out to be no-ops on a closer look:
header-pill / palette label parity was already aligned (visible
pill is a short CTA, both `aria-label`s say «جستجوی سریع»), and
real-time staff presence is a medium-size feature, not hygiene —
deferred separately.

### SD11 — mobile palette entry + OS-aware shortcut label

Two small friction points removed:

- Phones had **zero** entry to the command palette: the header
  «جستجو» pill was `hidden sm:inline-flex` and there's no
  keyboard. The pill is now `inline-flex` at every viewport; on
  mobile it collapses to an icon-only round button (text and the
  shortcut chip are `hidden sm:inline` / `hidden md:inline`).
- The `⌘K` kbd label was hard-coded — confusing on Windows/Linux
  where ⌘ doesn't exist. Added a `shortcutLabel` state, set in a
  client-only `useEffect` to `⌘K` on Apple platforms and `Ctrl+K`
  otherwise. The chip and tooltip render only after the platform
  is known, so there's no SSR/hydration mismatch or flash.
- Touched `frontend/src/app/dashboard/page.tsx` only.

### SD9 — loading state ≠ empty state on dashboard panels

Every list panel rendered «هیچ … نیست» when `items=[]`, which
is also the state during the ~200ms first fetch. Result: a
misleading "empty" flash that made fresh tab opens feel broken.

- `frontend/src/components/dashboard/EmptyState.tsx` — new shared
  components: `<EmptyState />` (icon + message + optional hint /
  action) and `<ListSkeleton rows={n} />` (animated stub rows
  matching list-item geometry). One look across the dashboard
  instead of eight one-off `<p className="text-sm text-...">`
  copies.
- Panels updated to set `loading=true` before fetch,
  `false` in `.finally()`, and gate the empty/items render on
  `!loading`:
  - `KycPanel.tsx`
  - `TicketsPanel.tsx`
  - `ChatPanel.tsx` (uses `loadingRooms` to avoid colliding with
    the existing `closed` state)
  - `TasksPanel.tsx`
  - `ClientsPanel.tsx`
  - `ProvidersPanel.tsx`
  - `AuditPanel.tsx`
  - `SocialTradingPanel.tsx` (already had a `loading` flag —
    swapped its plain `<p>در حال بارگذاری…</p>` and
    `<p>موردی یافت نشد.</p>` for the shared components)
- Wording preserved per panel («تیکتی نیست»، «موردی نیست»،
  «چتی نیست»، «یادداشتی نیست»، «کاربری یافت نشد»،
  «هیچ ارائه‌دهنده‌ای ثبت نشده»، «لاگی نیست»،
  «موردی یافت نشد») — just centered, sized, and bracketed by
  optional icon/hint slots so a future polish pass can add CTAs
  without re-touching every panel.
- Verified the `/dashboard` page compiles clean (no TS or runtime
  errors in `docker logs roco_frontend`).

### Detail-page featured image cap

The article detail page was rendering `featuredImage` with
`w-full h-auto`, letting a typical 1200×800 source photo balloon
to 500–700px tall on desktop and dominate the screen above the
text. Capped to a 21:9 wrapper with `object-cover`, matching the
poster-style framing common in editorial layouts.

- `frontend/src/app/academy/[slug]/page.tsx` — featured-image
  wrapper now `aspect-[21/9] bg-[var(--surface-2)]` with the
  `<img>` switched to `w-full h-full object-cover`. Glossary and
  video posts unaffected (they don't render a featured image
  inline).

### AC13 — promote seed bodies to `<h2>`

Audit finding: the ToC sidebar wasn't broken (it picks up `h3`
too), but seeded bodies used `<h3>` for primary sections —
rendering at sub-section size and making top-level headings look
demoted in the prose.

- Bulk update against the 8 article/guide rows in the academy
  seed: all top-level `<h3>` promoted to `<h2>`. Glossary entries
  unaffected (no headings).
- `backend/src/seed-academy.js` — same promotion in the seed
  source so a fresh seed run produces the right markup.

### AC12 — empty-state CTA on `/academy`

When filters (`type` / `category` / `q`) returned zero matches,
the empty-state read "پستی برای نمایش پیدا نشد" with no way
back. Added a «پاک کردن فیلتر‌ها» button that links to
`/academy` with no params. Only shown when at least one filter is
active — bare-empty (no posts at all) just shows the message.

- `frontend/src/app/academy/page.tsx` — empty block now renders
  the message + a conditional `<Link>` back to `/academy`.

### AC11 — featured/pinned posts

Editors had no way to highlight an evergreen guide; everything
sat in strict `publishedAt DESC` order. Added a boolean `featured`
column ordered first in the public listing.

- `backend/migrations/202605181400-posts-add-featured.js` — new
  `posts.featured` column (`BOOLEAN NOT NULL DEFAULT false`) +
  index. (Container is in dev mode with
  `sequelize.sync({ alter: true })` so the column was already
  created by the model change; the migration was inserted into
  `sequelize_meta` as already-applied. Also back-filled
  `sequelize_meta` with the 9 prior migrations that had run via
  `sync` and were never recorded.)
- `backend/src/models/index.js` — `featured` boolean on Post +
  index.
- `backend/src/controllers/postController.js` — `publicList`
  order now `[featured DESC, publishedAt DESC, createdAt DESC]`.
  `create` / `update` accept and persist the flag.
- `frontend/src/lib/academy.ts` + `dashboard/academy/types.ts` —
  added `featured?: boolean` to the public + admin Post types.
- `frontend/src/components/dashboard/academy/PostEditor.tsx` —
  «پست ویژه» checkbox in the editor sidebar, threaded through
  `draft` state and the save payload.
- Verified live: marking a post `featured` surfaces it first on
  `/api/posts/public`; unmarking restores chronological order.

### AC4 — search box on `/academy`

The backend's `publicList` already supported a `q` param (iLike
against title + excerpt), but nothing in the UI exposed it.
Visitors had no way to find a specific post besides browsing.

- `frontend/src/components/academy/Filters.tsx` — new optional
  `showSearch` + `activeQ` props. Renders a plain GET form with
  hidden inputs for `type`/`category` so an in-progress filter
  survives the search submit. Adds a «پاک کردن» link when `q` is
  set. Type/category chip clicks now include `q` so refining a
  search doesn't drop it. No JS — pure server-rendered form.
- `frontend/src/app/academy/page.tsx` — accepts `q` from
  searchParams, passes to `fetchPostList`, and threads it through
  Filters + Pagination.
- Scope kept minimal: search only lives on the main `/academy`
  page. Per-category and per-tag pages can pick it up later if
  worth it.

Verified live: `?q=تحلیل` returns the matching post; an
unmatched query renders the empty state plus the clear-link.

### AC2 — slugify preserves Persian word boundaries

The slugifier was stripping ZWNJ (U+200C, the Persian zero-width
non-joiner) along with ZWJ and tatweel, which collapsed compound
words like `می‌خواهم` into `میخواهم` — visually misspelled when
shared as URLs. ZWNJ acts as a word-break inside Persian
compounds, so the slug should preserve that break.

- `backend/src/lib/slugify.js` — ZWNJ now maps to `-` (hyphen)
  before the rest of the strip pass. Examples:
  `گام‌های ساختن…` → `گام-های-ساختن…` (was `گامهای-ساختن…`);
  `کپی‌ترید` → `کپی-ترید` (was `کپیترید`).
- One-off re-slug pass against the 14 seeded academy posts: 9
  slugs updated, 5 unchanged (titles with no ZWNJ), 0 collisions.
  Verified the new slugs resolve 200 on `/academy/[slug]` and
  show up correctly in the listing.

Note: no 301 redirects from old → new slugs. The seeded posts
were created two days ago and have zero external traffic, so the
breakage surface is empty. Any future ZWNJ slug change after
public exposure should ship with a redirect table.

### AC1 — delete orphan dev data from academy

A `test` category and a `test-title` post (BL0 development
leftovers) were live on `/academy`, in the category filter, and
in the sitemap. Deleted via:

`Post.destroy({ where: { slug: 'test-title' } })`,
`PostCategory.destroy({ where: { slug: 'test' } })`.

Public listing total dropped from 15 → 14 posts; category dropdown
now lists only the 5 real categories.

### Academy — sample content seed

Added a Persian sample-content seeder so the academy/blog feature
ships with real-looking posts in every category instead of an empty
listing on first run.

- `backend/src/seed-academy.js` — new idempotent seed: 5 categories
  (basics, forex-education, social-trading, market-analysis,
  risk-management), 6 tags, and 14 published posts. Mix of all four
  post types: 5 articles, 4 guides, 2 videos, 4 standalone glossary
  terms (اسپرد، پیپ، افت سرمایه، کپی‌ترید). Findorcreate on slug so
  re-running won't duplicate. Author defaults to the first
  admin/support user; accepts `node src/seed-academy.js <email>` to
  override.
- Ran the seeder against local DB — all 14 posts created, visible
  at `/academy` and filterable by category/tag.

Note: running this in prod is a one-shot — the seeder is meant for
demo / fresh-install scenarios, not as part of the regular
deploy.

## [Unreleased] - 2026-05-15

### SD5 — Widen dashboard on big screens

`max-w-6xl` (1152px) capped the dashboard the same on a 1080p
laptop and a 1920p monitor — on the larger screen, the right
third was empty margin. Bumped the cap so wide displays
actually use the pixels they have.

- `frontend/src/app/dashboard/page.tsx` — header inner and the
  sidebar+main flex container go from `max-w-6xl mx-auto px-6
  md:px-10` to `max-w-[1600px] mx-auto px-6 md:px-10 xl:px-12`.
  At 1920px the main work area widens roughly +50%
  (≈820px → ≈1250px) while smaller viewports are unchanged.
- Individual panels still set their own widths where it
  matters (modals stay `max-w-lg`, command palette stays
  `max-w-xl`, etc.).

Closes SD5 from `pending-work.md`.

### SD4 — Command palette + digit shortcuts

Per-panel search boxes meant support staff had to context-switch
to find a customer / ticket / post. Added a cross-panel quick-jump
palette and number-key tab shortcuts.

- `frontend/src/components/dashboard/CommandPalette.tsx` — new
  modal opened with `⌘K` / `Ctrl+K`. Debounced (180ms) parallel
  search against `/api/stats/clients?search=`, `/api/tickets?q=`,
  and `/api/posts?q=`. Results flattened into a single
  keyboard-navigable list with a kind chip («کاربر» / «تیکت» /
  «پست»), title, and subtitle. `↑/↓` move the cursor, `Enter`
  selects, `Esc` closes, click-outside closes. Empty-state hint
  describes what's searchable. Body scroll locked while open.
  Min query length 2 chars (1-char queries hit the network for
  too many rows). Uses `Promise.allSettled` so a failed source
  doesn't kill the others.
- `useTabDigitShortcuts(tabs, setTab)` — exported helper from
  the same file. `1`-`9` switch to the corresponding sidebar
  item (work-queue → people → catalog → system order). Ignored
  while typing in inputs/textareas/contenteditables, and
  ignored when modifier keys are held.
- `frontend/src/app/dashboard/page.tsx` — wired the palette in
  via `paletteOpen` state. Global `⌘K`/`Ctrl+K` listener
  toggles it. `useTabDigitShortcuts` registered with the
  visible-tab order (audit included only for admins, no
  shortcut since it's 10th). New «جستجو ⌘K» discoverability
  pill in the header. Result handler routes by kind:
  *client* → switch to `clients` tab + open `CustomerDrawer`;
  *ticket* → switch to `tickets` tab + open via existing
  `pendingTicketId` path; *post* → switch to `academy` tab.

Closes SD4 from `pending-work.md`.

### SD6 — Align dashboard chrome with the public site

The dashboard had its own header pattern (`Brand` + `Bell` +
`Mute` + `Theme` + `StaffMenu`) that diverged from the public
`SiteHeader` avatar-dropdown built in HP1 — three separate
icon buttons next to the staff dropdown, with the toggles
sitting outside any user-scoped surface. Unified them.

- `frontend/src/components/dashboard/StaffMenu.tsx` — rewritten
  to match the public `AccountMenu` pattern: rounded chip
  trigger (border + avatar + truncated name), structured
  dropdown surface (header / username editor / settings row
  with inline `ThemeToggle` + `MuteToggle` / logout). Escape
  closes the menu in addition to click-outside. Username
  editor preserved verbatim — it's staff-only and has no
  equivalent on the public dropdown.
- `frontend/src/app/dashboard/page.tsx` — dropped the inline
  `<MuteToggle />` and `<ThemeToggle />` next to the bell;
  they now live inside the avatar dropdown. Imports cleaned.

The dashboard header is now: `Brand` + role label, bell,
avatar chip — same rhythm as the public site, one set of
toggles, one place users look for account-scoped settings.

Closes SD6 from `pending-work.md`.

### SD2 + SD3 — Trim stats row, badges on every queue tab

The top stat stripe is gone. The 3 actionable counts that used
to live there (KYC pending, open tickets, pending chats) are
now badges on the matching sidebar items, alongside the
existing internal-notes badge. The 2 info-only stats moved
onto the Clients panel itself.

- `frontend/src/app/dashboard/page.tsx` — removed the 5-card
  stat grid from the header entirely. Header is now just brand
  + user actions (balanced `py-4`). All 4 actionable counts
  feed `Sidebar` via the `badges` prop:
  `{ kyc, tickets, chat, internal_notes }`. `stats` state is
  kept so the socket-driven refresh continues to update the
  badges live.
- `frontend/src/components/dashboard/ClientsPanel.tsx` —
  added an inline header chip row showing «کل کاربران» (from
  `/api/stats/dashboard.totalClients`) and «امروز» (from
  `totalClientsToday`). Numbers rendered with `Intl.NumberFormat('fa-IR')`.
- `frontend/src/components/dashboard/StatCard.tsx` deleted —
  no remaining consumers.

Closes SD2 and SD3 from `pending-work.md`. Tier 1 of the
dashboard cleanup bundle (SD1 + SD2 + SD3) is complete.

### SD1 — Dashboard left sidebar

Replaced the 10-tab horizontal `<nav>` row in the dashboard
header with a grouped left sidebar. Tabs scrolled off-screen
on narrow desktops and gave no sense of category; now they're
chunked into «صف کاری», «افراد», «کاتالوگ», «سامانه».

- `frontend/src/components/dashboard/Sidebar.tsx` — new
  component. Vertical sidebar with icon + label per tab, group
  headers, active state (accent icon + filled row), and a
  badge slot per item (currently fed by `internal_notes`
  unread; SD3 will wire KYC/tickets/chat counts). On `<md`
  collapses to a horizontal scrolling tab strip so support
  reps on tablets/phones still get all entries. Audit tab
  filtered to admins, same as before.
- `frontend/src/app/dashboard/page.tsx` — dropped the inline
  `<nav>` tab bar. Layout is now `<header>` (brand + stats
  row) followed by a flex container holding `<Sidebar />` +
  `<main>`. `tasksUnread` flows in via the `badges` prop.

Closes SD1 from `pending-work.md`.

### HP2 — Contact-Us section rework

The homepage had two near-identical inline contact blocks (one
in `PublicHome`, one in `ClientHome`) with a broken responsive
grid (`sm:grid-cols-3 md:grid-cols-2` — fewer columns at the
larger breakpoint). Replaced with a single shared component.

- `frontend/src/components/ContactSection.tsx` — new shared
  section. Centered eyebrow + heading + short subtitle, then a
  4-card row of contact methods: phone, email, Bale support,
  Bale channel. Responsive: 1 col `xs`, 2 cols `sm`, 4 cols
  `lg+`. Cards have an icon block, an eyebrow label, and the
  value as LTR text (so emails / phone numbers / handles read
  correctly inside the RTL page). Hover lifts the accent
  border + colors the icon block.
- Replaced the inline blocks in `frontend/src/app/page.tsx`
  with `<ContactSection />` (both `PublicHome` and
  `ClientHome` paths). Dropped the now-unused `PhoneIcon`,
  `EmailIcon`, `TelegramIcon` helpers at the bottom of the file.
- Phone displayed in Persian digits «۰۲۱ ۹۲۰۲ ۹۴۹۶»; the
  underlying `tel:` href stays ASCII.

Decision per HP2's open question: no contact form. Logged-in
users already have `/ticket` and `/chat`; visitors get
phone/email/Bale. Adding a form would require a new
`ContactMessage` model, anti-spam, and SMTP plumbing for no
real gain over the existing channels.

Closes HP2 from `pending-work.md`. Homepage UI refresh bundle
(HP1 + HP2) complete.

### HP1 — Navbar UI rework

Replaces the previous "row of 11 buttons" header (brand, name,
logout, account, wallet, آکادمی, راهنمای اتصال, سایت اصلی, bell,
mute, theme) with a modern two-region layout, an avatar
dropdown for logged-in users, and a mobile drawer.

- `frontend/src/components/Header.tsx` — full rewrite.
  - Self-fetches `/api/auth/me` on mount; no more per-page
    `right`/`userRole` props. Pages just render `<SiteHeader />`.
  - Desktop (`md+`): brand + primary text-link nav («آکادمی»,
    «راهنمای اتصال», «سایت اصلی») on the start, utility cluster
    (wallet for clients, bell for any role) + account chip on
    the end. Active route gets ink-1 + medium weight; inactive
    gets ink-2 with hover.
  - Avatar chip opens a dropdown menu: user name + email,
    «حساب کاربری» (or «داشبورد» for support/admin), theme +
    mute toggles inline, «خروج». Click-outside + Escape close.
  - Logged-out CTA is a single solid `btn-primary`
    «ورود / ثبت‌نام» (replaces the small outline «ورود» link).
  - Mobile (`<md`): brand + bell + hamburger. Hamburger opens
    a slide-in drawer from the right with the nav links, auth
    section, and theme/mute toggles. Body scroll locked while
    open; closes on route change and on Escape via the desktop
    pattern (close icon explicit on mobile).
  - Sticky header kept; bumped backdrop blur from `sm` to `md`
    and the surface to `bg-[var(--bg)]/75` for stronger
    legibility over content.
- Sweep — removed the now-dead `right`/`userRole` props from
  every consumer (`app/page.tsx`, `connection-guide`, `kyc`,
  `ticket`, `social-trading`, `login`, `client-login`,
  `forgot-password`, `reset-password`, `account/layout.tsx`).
  Dropped the duplicate me-fetching from `connection-guide`
  since the header handles it now. Dead `Link` imports cleaned.
- `frontend/src/components/academy/AcademyHeader.tsx` deleted —
  it was a thin wrapper from the last patch and is redundant
  now that `SiteHeader` is self-contained.
- `frontend/src/app/academy/layout.tsx` — uses `SiteHeader`
  directly instead of `AcademyHeader`.

Closes HP1 from `pending-work.md`.

### Academy — Post detail sidebar (ToC + recent posts)

Post pages were a narrow single-column read with nothing to do
on the side — felt empty on wide screens. Promoted the layout
to two columns on `lg+` with a sticky right-rail sidebar.

- `frontend/src/components/academy/toc.ts` — server-side regex
  pass over the (already sanitized) body. Injects `id` attrs
  onto H2/H3 headings and returns the heading list. Keeps
  Persian/Arabic in ids (HTML5 allows it), deduplicates clashes,
  preserves existing ids when present.
- `frontend/src/components/academy/PostSidebar.tsx` — renders
  «فهرست مطالب» + «پست‌های اخیر» blocks. Sticky `top-20` on
  `lg+` so it tracks scroll under the navbar.
- `frontend/src/app/academy/[slug]/page.tsx` — switched to a
  `max-w-6xl` `grid-cols-[1fr_280px]` layout; body now renders
  `bodyWithIds` (anchorable). ToC is hidden for glossary entries
  and for posts with fewer than 2 headings. Pulls 6 recent
  posts via `fetchPostList({ limit: 6 })`, drops the current one,
  caps at 5. Bottom "پست‌های مرتبط" row kept — different purpose.
- `scroll-mt-20` on the article body so `#heading` jumps land
  below the sticky navbar.

### Academy — Shared site navbar on every academy page

`/academy` and its sub-pages rendered with no header, so users
hit a dead-end page (no way back to the dashboard / account /
login). Added the standard `SiteHeader` chrome via a layout so
all academy routes share it without breaking SSR/ISR.

- `frontend/src/components/academy/AcademyHeader.tsx` — `'use client'`
  wrapper that fetches `/api/auth/me` and renders `SiteHeader`
  with the right login/logout affordance.
- `frontend/src/app/academy/layout.tsx` — server-component layout
  that mounts `AcademyHeader` above `{children}`. Academy pages
  stay Server Components — only the header is client-rendered.

### Fix — Academy listing empty under Docker

Published posts didn't appear on `/academy` (or any of the
academy server-rendered pages) when the stack ran via
`docker-compose`. `lib/academy.ts` resolved the backend through
`NEXT_PUBLIC_API_URL=http://localhost:4000`, but the academy
pages are Server Components — their fetches run inside the
`roco_frontend` container, where `localhost` is the frontend
itself, not the backend. Every fetch hit ECONNREFUSED, was
swallowed by the try/catch in `fetchPostList`, and the page
fell through to "پستی برای نمایش پیدا نشد."

Browser-side dashboard calls were unaffected because they hit
the host's mapped port from the user's machine.

- `frontend/src/lib/academy.ts` — when running on the server,
  prefer `INTERNAL_API_URL` (docker service hostname) and fall
  back to `NEXT_PUBLIC_API_URL` for the browser bundle.
- `docker-compose.yml` — set `INTERNAL_API_URL=http://backend:${BACKEND_PORT}`
  on the `frontend` service so SSR reaches the backend over the
  docker network.

### Academy / Blog — BL7 sitemap + robots (bundle complete)

Last step in the academy bundle. Adds discoverability glue so
the new content actually surfaces in search.

- `frontend/src/app/sitemap.ts` — Next-generated `/sitemap.xml`
  including `/`, `/academy`, `/academy/glossary`, every
  published post, every category, every tag. `revalidate: 60`
  matches the rest of the academy ISR.
- `frontend/src/app/robots.ts` — Next-generated `/robots.txt`.
  Allows `/` and `/academy`; disallows authenticated and
  flow-only paths (`/dashboard`, `/account`, login/reset, kyc,
  ticket, chat, wallet). Points crawlers at `${SITE_URL}/sitemap.xml`.

The full BL0–BL12 academy bundle is now shipped. The plan is
honored end-to-end — backend models + endpoints, slugify, XSS
sanitization, image upload, TipTap editor, dashboard tab,
public listing/detail/category/tag/glossary pages, header link,
SEO + JSON-LD, and now sitemap/robots.

### Academy / Blog — BL6 SEO depth

Brings the academy pages up to a respectable SEO baseline.
Per-page metadata was already in place since BL2/BL3/BL4/BL5 —
this round adds canonical URLs, JSON-LD structured data, and
an absolute `metadataBase` so OG image URLs resolve correctly.

- `frontend/src/lib/siteUrl.ts` — `SITE_URL` from
  `NEXT_PUBLIC_SITE_URL` (localhost fallback in dev), plus an
  `abs(path)` helper.
- `app/layout.tsx` — `metadataBase: new URL(SITE_URL)` so all
  relative `openGraph.images` and `alternates.canonical` paths
  resolve to absolute URLs in the rendered `<meta>` tags.
- `alternates.canonical` added on every academy page (listing,
  category, tag, glossary, post detail).
- `components/academy/JsonLd.tsx` — minimal helper that emits
  `<script type="application/ld+json">` with `</` escaped
  defensively.
- Post detail (`/academy/[slug]`):
  - JSON-LD `Article` (or `DefinedTerm` for glossary entries),
    with `datePublished`, `image`, `publisher`,
    `mainEntityOfPage`.
  - JSON-LD `BreadcrumbList` (آکادمی → category → post title).
- Glossary index (`/academy/glossary`): JSON-LD `DefinedTermSet`
  with one `DefinedTerm` per entry.

Sitemap and robots.txt land in BL7.

### Academy / Blog — BL11 header link

Added «آکادمی» link to `SiteHeader` (`frontend/src/components/Header.tsx`),
visible on all viewports for both anonymous and authenticated
visitors. Sits between the wallet widget / login state and the
existing «راهنمای اتصال» link.

The standalone navbar rework (HP1 in `pending-work.md`) will
revisit placement and styling once the academy bundle is fully
done.

### Academy / Blog — BL5 glossary index

New `/academy/glossary` — server component, `revalidate: 60`.
Alphabetical (Persian alphabet) listing of every published
`type='glossary'` post. Top jump-bar with one button per Persian
letter (active letters are highlighted, empty letters dimmed);
each section is anchor-linked (`#letter-<l>`).

- First-letter normalization handles Arabic ك/ي/ى/ة/أ/إ/آ
  variants (so "آلفا" and "الفا" both bucket under «ا»).
- Within each letter, entries are sorted via
  `Intl.Collator('fa')` for proper Persian alphabetical order.
- Anything starting with a non-Persian character lands in a
  «سایر» bucket at the end.

### Academy / Blog — BL4 category and tag pages

Two new public routes, both server components with
`revalidate: 60`. Reuse the BL2 `PostCard` / `Filters` /
`Pagination` components.

- `/academy/category/[slug]` — listing scoped to one category.
  Header shows category name + description; type-filter row is
  visible, category-filter row is hidden (we're already in one).
  Per-page `generateMetadata` derives title and description from
  the category itself. 404 when slug doesn't resolve.
- `/academy/tag/[slug]` — listing scoped to one tag. Same shape,
  header reads "برچسب #<name>".

Linked-to from BL3: post-detail breadcrumb routes back through
the category page; tag chips at the bottom land on the tag page.

### Academy / Blog — BL3 public detail page

New route `/academy/[slug]` — server component, `revalidate: 60`.
Renders the sanitized HTML body inside Tailwind `prose`,
type-specific layouts, breadcrumb, tag chips, and three related
posts from the same category.

- `app/academy/[slug]/page.tsx`. 404 (`notFound()`) when the slug
  isn't published. Body uses `dangerouslySetInnerHTML` — safe
  because BL12's `sanitizeBody` allowlist runs at write time
  (off-allowlist tags/attrs are gone before reaching the DB).
- Type-specific:
  - `video` — embeds the iframe via `resolveVideoEmbedUrl`
    (YouTube/Aparat) above the body.
  - `glossary` — compact "واژه: <term>" header layout.
  - `article` / `guide` — title + featured image + body.
- `generateMetadata` provides per-post `title` / `description` /
  OpenGraph + Twitter card with featured image fallback. Full
  JSON-LD Article schema lands in BL6.
- Tag chips link to `/academy/tag/<slug>` (built in BL4).
- Related posts: same category, three latest, current post
  excluded.

### Academy / Blog — BL2 public listing page

First public-facing piece. New route `/academy` is a server
component with `revalidate: 60` (SSG + ISR) — Persian/RTL,
themed, no JS needed for initial paint.

- `frontend/src/app/academy/page.tsx` — fetches published posts +
  categories in parallel, paginates 12 per page (URL-driven).
- `frontend/src/lib/academy.ts` — server-side fetch helpers
  (`fetchPostList`, `fetchPostBySlug`, `fetchCategories`,
  `fetchTags`, `absImage`). All reads tagged
  `next: { revalidate: 60 }`. Errors swallowed → empty list, so
  build never fails when the API is briefly unreachable.
- `frontend/src/components/academy/PostCard.tsx` — card with
  featured image (or type-specific placeholder), type badge,
  category, excerpt, Persian-localized publish date.
- `frontend/src/components/academy/Filters.tsx` — `<Link>`-based
  filter chips for type and category. URL-bookmarkable, fully
  server-rendered. Will be reused by BL4 category/tag pages.
- `frontend/src/components/academy/Pagination.tsx` — RTL-aware
  prev/next + "page X of Y".

Categories and tags get their own routes in BL4. Detail page is
BL3 (next).

### Academy / Blog — BL8 dashboard «آکادمی» tab

First user-visible piece of the academy bundle. Support and admin
seats now have an «آکادمی» tab on `/dashboard` between «یادداشت‌های
داخلی» and «تغییرات اخیر».

- New `frontend/src/components/dashboard/AcademyPanel.tsx` — top
  level. Three sub-tabs: «پست‌ها» / «دسته‌بندی‌ها» / «برچسب‌ها».
- `academy/PostsList.tsx` — filters (search, status, type,
  category), inline edit/delete, status + type badges, slug shown
  for confirmation.
- `academy/PostEditor.tsx` — full create/edit form. Two-column
  layout: title + slug + excerpt + RichTextEditor (BL9) on the
  left; type / status / category / tags / featured-image picker /
  conditional video URL or glossary term / publish-date and
  collapsible SEO panel on the right. Featured-image upload calls
  the BL10 endpoint. Save buttons: «ذخیره پیش‌نویس» and
  «انتشار / بروزرسانی».
- `academy/CategoriesPanel.tsx` — list + create/edit/delete with
  slug auto-derivation; in-use categories can't be deleted (server
  returns 409, surfaced as alert).
- `academy/TagsPanel.tsx` — chip layout, inline create + delete.
- `dashboard/types.ts`: added `'academy'` to `Tab`. Wired into the
  URL `?tab=` whitelist + nav buttons + render switch in
  `dashboard/page.tsx`.

This is the first time content can actually be authored. The
public read paths (BL2 / BL3) still aren't built, so anything
saved here is invisible to end users until those land. From here:
BL2 (listing) → BL3 (detail) → BL4 (category/tag pages) → BL5
(glossary) → BL11 (header link) → BL6/BL7 (SEO + sitemap).

### Academy / Blog — BL9 TipTap rich-text editor

New `frontend/src/components/academy/RichTextEditor.tsx` —
WYSIWYG editor for the dashboard «آکادمی» tab (BL8). RTL by
default, Persian toolbar labels.

- TipTap 2.x (React 18 compat). Extensions: StarterKit
  (paragraph, heading, bold, italic, lists, blockquote, code,
  codeblock, horizontal rule, history), Underline, Link, Image,
  TextAlign, Placeholder, plus a custom `IframeNode` for inline
  YouTube / Aparat embeds.
- Image upload via the BL10 endpoint
  (`POST /api/posts/uploads/image`), wired to both a toolbar
  button and drag-drop into the editor surface.
- Video embed: prompts for a YouTube or Aparat URL, normalizes
  via `videoEmbed.ts` (handles `youtu.be`, `/watch?v=`,
  `/embed/`, `/shorts/`, Aparat `/v/`, `/embed/`,
  `/video/video/embed/videohash/...`), inserts as an iframe.
  Anything else is rejected client-side; server allowlist
  (BL12) is the authoritative gate.
- External links auto-get `target="_blank"` +
  `rel="noopener noreferrer"`.
- Added `@tailwindcss/typography` so the editor and the public
  detail page (BL3) can share the `prose` class for consistent
  long-form styling.
- Added base TipTap CSS to `globals.css` — placeholder rule
  (RTL-aware), 16:9 iframe wrapper, image max-width.

Editor is self-contained: `<RichTextEditor value onChange />`
returns the current HTML on every keystroke; the parent saves
it via the existing `PATCH /api/posts/:id`. Sanitization is
already enforced server-side by BL12.

### Academy / Blog — BL10 image uploads

New image-only upload endpoint for the academy:
`POST /api/posts/uploads/image` (support/admin). Accepts a single
`image` field (PNG/JPEG/WebP, max 8 MB), runs the same magic-byte
sniff as KYC/ticket uploads (`validateFileTypes`), and returns
`{ ok: true, url }` — S3-hosted when Parspack credentials are
configured, local `/uploads/...` fallback otherwise.

- New `backend/src/middleware/imageUpload.js`: dedicated multer
  instance with an image-only fileFilter (the general `upload`
  middleware also accepts PDF/DOCX, which we don't want here).
- `postController.uploadImage` thin wrapper around
  `lib/storage.uploadFile`.

This is the storage primitive that the BL9 TipTap editor will
call from drag-drop and the BL8 featured-image picker will use.
The post body itself stores the resulting URL inside an `<img>`
tag — sanitized by BL12 on save (off-allowlist tags/attrs
dropped).

### Academy / Blog — BL12 server-side HTML sanitization

XSS hardening for user-submitted post content. New
`backend/src/lib/sanitizeHtml.js` wraps `sanitize-html` (v2.17.4)
with two modes:

- `sanitizeBody(html)` for the rich-text post body. Allowlist
  covers normal formatting (`p`, headings, `strong`, `em`, lists,
  blockquote, code/pre, tables, `figure`/`figcaption`, `mark`,
  `sub`/`sup`), plus links, images, and iframes. `script`,
  `style`, `onclick` and friends are dropped; `javascript:` /
  `data:` URIs are blocked from `href` and `src`. Iframes are
  restricted to YouTube and Aparat hosts only — anything else is
  removed. `target="_blank"` links auto-get `rel="noopener
  noreferrer"`.
- `sanitizePlain(text)` for excerpt / SEO title / SEO description
  / glossary term / post title — strips every tag and collapses
  whitespace.

Wired into `postController.create` and `postController.update` via
a `cleanPostInput` helper run before validation. Slug is left to
the BL1 slugify path (which is already strict).

Why: per the build order, BL12 has to land before BL10 (image
upload) and BL9 (TipTap editor) start sending HTML — otherwise the
first day the editor ships, anyone with a support seat could embed
a `<script>` tag that fires for every public reader.

### Academy / Blog — BL1 Persian-safe slugify

- New `backend/src/lib/slugify.js`. Preserves Persian letters
  (so `/academy/راهنمای-فارکس` works), normalizes Arabic
  variants (ك→ک, ي→ی, ة→ه), converts Arabic-Indic and Persian
  digits to ASCII, strips ZWJ/ZWNJ/tatweel/diacritics, lowercases
  ASCII, collapses whitespace and punctuation to hyphens, caps at
  120 chars.
- `postController.create`: if slug omitted, auto-derive from
  title and auto-suffix on collision (`-2`, `-3`, …). If slug
  provided manually, normalize then 409 on collision.
- `postController.update`: re-slugify any provided slug (manual
  collisions still 409).
- `postCategoryController` and `postTagController`: same
  treatment — auto-derive from name when slug omitted, normalize
  when provided.

Why: Persian readers expect Persian URLs; transliteration loses
information (especially for proper nouns and Persian-specific
financial terms). Auto-derive removes friction for marketing
authors.

### Academy / Blog — BL0 foundation

Backend scaffolding for the new public content hub at `/academy`.
Pure plumbing — nothing user-visible until the admin UI (BL8) and
public pages (BL2/BL3) ship.

- New models: `Post`, `PostCategory`, `PostTag`, `PostTagLink` in
  `backend/src/models/index.js`. Posts carry `title`, `slug`,
  `excerpt`, `body`, `type` (`article` / `guide` / `video` /
  `glossary`), `status` (`draft` / `published`), `featuredImage`,
  `videoUrl`, `glossaryTerm`, SEO fields (`seoTitle`,
  `seoDescription`, `ogImage`), `publishedAt`, `categoryId`,
  `authorId`. Many-to-many tags via `post_tag_links`.
- New migration `backend/migrations/202605151200-create-academy.js`
  creates the four tables with appropriate indexes (slug uniqueness,
  status/type/category/published_at filters).
- New controllers: `postController`, `postCategoryController`,
  `postTagController`. Public read endpoints (`GET /api/posts/public`,
  `GET /api/posts/public/:slug`, `GET /api/post-categories/public`,
  `GET /api/post-tags/public`) filter to `status='published'` and
  support filtering by type / category / tag / search. Admin
  endpoints (support+admin) cover full CRUD + draft visibility.
- All writes audited (`post.created`, `post.updated`, `post.deleted`,
  same for categories/tags) with before/after diffs.
- `publishedAt` auto-stamps the first time `status` flips to
  `published`. Slug clashes return 409. Categories with attached
  posts can't be deleted (409).
- Routes wired in `backend/src/server.js`.

Why: foundation for the new content hub agreed in this session
(DB-backed, support/marketing authored, public, four content types,
in main nav, SEO-first). BL1 (slug helper) → BL12 (XSS sanitize) →
BL10 (image upload) → BL9 (TipTap editor) → BL8 (admin tab) come
next per the order in `pending-work.md`.

## [Unreleased] - 2026-05-14

### Internal-note system hardening

Five follow-ups on the internal-notes feature, in addition to the
"done" popup landed earlier today:

1. **Socket broadcast scoped to staff.** `tasks:update` was previously
   `io.emit(...)` — leaked to every connected socket, including
   clients, and triggered a full `/api/tasks` refetch on every
   listener. Sockets now join a `staff` room on connect (in
   `backend/src/sockets/chat.js`) when `role ∈ {support, admin}`, and
   `taskController.broadcast` emits to that room only.
2. **Dropped the unused `refId` column.** It was settable via API but
   never wired into UI on either side, and the dashboard has no
   per-entity deep links to point it at. Migration
   `202605141300-tasks-drop-ref-id.js`; field removed from the Task
   model, the create controller, and audit details.
3. **First-close popup, race-safe.** New `closed_at` column on
   `tasks` (migration `202605141400-tasks-add-closed-at.js`,
   backfills existing closed rows from `updated_at`). On the
   `open → closed` transition the controller now does a conditional
   `Task.update` gated on `closed_at IS NULL` — only the winner of a
   concurrent close fires the assigner popup, and a re-open → re-close
   never re-fires it.
4. **Body revision history.** New table `task_body_revisions`
   (migration `202605141500-create-task-body-revisions.js`) +
   `TaskBodyRevision` model. The controller snapshots the OLD body
   before each overwrite. New endpoint `GET /api/tasks/:id/revisions`
   and a «تاریخچهٔ ویرایش» toggle in the task detail view show prior
   versions with editor + timestamp.

Why: items 1 and 3 are correctness fixes (privacy leak + race +
duplicate-notify); 2 removes dead weight; 4 makes the "collaborative
note" promise auditable without manual DB digging.

### Security: stop persisting plaintext password in KYC submissions

`kycController.submit` and `kycController.resubmit` were storing the
entire `req.body` into `Kyc.data` (a JSONB column). Because the same
request body carries `password` and `passwordConfirm` (used once to
build `User.passwordHash`), every KYC row in the DB ended up with the
user's plaintext password sitting in `data.password`. Added a
`stripSecrets()` helper that removes `password` and `passwordConfirm`
before `Kyc.create`; both callsites now go through it.

**Required prod step:** scrub the existing rows with
`UPDATE kyc SET data = data - 'password' - 'passwordConfirm' WHERE data ? 'password';`
(run once after the backend deploys).

### Internal-note assigner backfill

Migration `202605141200-tasks-add-assigned-by.js` now backfills
`assigned_by_id = created_by_id` for pre-existing rows that already had
an assignee — so the done-popup fires for tasks assigned before this
deploy, instead of silently doing nothing for the transition window.

### Internal-note "done" popup for the assigner

When an internal note is closed (status flips `open` → `closed`), the
support agent who *assigned* it now gets the same in-app popup that the
assignee saw on assignment — closing the loop. The popup is suppressed
if the assigner is the one closing the note.

Backend: new migration
`backend/migrations/202605141200-tasks-add-assigned-by.js` adds an
`assigned_by_id` FK on `tasks` so we know who handed the note over.
`Task.assignedBy` association in `models/index.js`. `taskController`
stamps `assignedById = req.user.id` whenever an assignment is set
(create or update), clears it when the assignment is removed, and on
the `open→closed` transition fires `sendAssignmentNotify({ kind:
'task_done', ... })` to the prior assigner. Eager-loads and `attachId`
include `assignedBy` for parity with `assignedTo`.

Frontend: `AssignmentPopup.tsx` icon map gains `assignment_task_done:
'✅'` — the rest of the popup machinery already handles any
`assignment_*` type via the bell stream, so no new wiring needed.

Why: previously the assigner had no signal when the work they handed
off was finished — they had to refresh the list. Reusing the existing
«بستن» action means no new UI surface for the assignee.

## [Unreleased] - 2026-05-13

### Internal-note assignment + in-app assignment popup

Internal notes can now be assigned to a specific support agent. The
create modal has a new «واگذاری به» dropdown (optional), and the task
detail view exposes the same selector so an assignment can be changed
after creation. The list row badges the assignee inline.

A new in-app popup fires for the assignee whenever a note is assigned
to them (and not by them). The same popup also fires on ticket and
chat **transfers** (not on self-claim). It's a custom dismissable
toast bottom-end of the dashboard with «مشاهده» / «بعداً» actions —
not the browser's `Notification` API. A persistent bell-entry is also
created via the existing `notify()` pipeline so the event survives a
reload.

Backend: new migration
`backend/migrations/202605131600-tasks-add-assigned-to.js` adds the
`assigned_to_id` FK on `tasks`. `Task.assignedTo` association in
`models/index.js`. `taskController` accepts/validates `assignedToId`
on create + update and emits `assignment:notify` (socket event +
Notification row). `ticketController.transfer` and
`chatController.transfer` emit the same event for the new assignee.

Frontend: new `AssignmentPopup` component mounted in
`/dashboard/page.tsx`, listens for `assignment:notify` and queues
visible toasts. `TasksPanel` updated for the assignee selector +
detail control + list badge.

Files: `backend/migrations/202605131600-tasks-add-assigned-to.js`
(new), `backend/src/models/index.js`,
`backend/src/controllers/taskController.js`,
`backend/src/controllers/ticketController.js`,
`backend/src/controllers/chatController.js`,
`frontend/src/components/AssignmentPopup.tsx` (new),
`frontend/src/app/dashboard/page.tsx`,
`frontend/src/components/dashboard/TasksPanel.tsx`.

### New «تغییرات اخیر» tab (staff release notes)

Added a `changelog` tab to the support dashboard nav, between
«یادداشت‌های داخلی» and (admin-only) «لاگ عملیات». Renders
`ChangelogPanel` — a static, Farsi list of recent app updates so
support staff can see what's changed without us pinging them.

Content is hard-coded in `ChangelogPanel.tsx` (`ENTRIES` array) for
now — no backend. Seed entries cover today's user-facing changes:
the username Farsi support, the «وظایف» → «یادداشت‌های داخلی»
rename, the latest-task callout on drawer + profile, the
stacking-context fix, and the new tab itself.

Files: `frontend/src/components/dashboard/ChangelogPanel.tsx` (new),
`frontend/src/components/dashboard/types.ts`,
`frontend/src/app/dashboard/page.tsx`.

### Follow-ups (2026-05-13)

- **Renamed «وظایف» → «یادداشت‌های داخلی»** across all user-facing
  strings (dashboard tab, customer profile section, page heading,
  empty states, create-task button + modal title, delete confirm).
  Frontend tab id also renamed `tasks` → `internal_notes` so deep-link
  URLs match (`?tab=internal_notes&taskId=…`). Updated `Tab` union in
  `types.ts`, the two tab-name allowlists in `dashboard/page.tsx`, the
  setTab call from the `tasks:open-create` event, the tab nav array
  + active-tab checks, and all three deep-link sites
  (`CustomerTasks.tsx`, `CustomerDrawer.tsx`, profile page). Backend
  API routes (`/api/tasks`), DB tables (`tasks`, `task_comments`,
  `task_reads`), and the `tasks:update` socket event are unchanged —
  too invasive to rename. Files: `frontend/src/app/dashboard/page.tsx`,
  `frontend/src/components/dashboard/TasksPanel.tsx`,
  `frontend/src/components/dashboard/CustomerTasks.tsx`,
  `frontend/src/app/dashboard/customer/[id]/page.tsx`. Reason: the
  feature is shared notes, not assigned to-dos — the name was misleading.
- **Usernames now accept Persian letters** (in addition to English,
  digits, `. _ -`). Loosened `USERNAME_RE` to include `[؀-ۿ‌‏]`
  (Arabic/Persian block + ZWNJ/RTL marks). Updated error message and
  the in-UI hint in `StaffMenu.tsx`. Files:
  `backend/src/controllers/userController.js`,
  `frontend/src/components/dashboard/StaffMenu.tsx`.
- **Latest internal note surfaced on customer drawer + profile page.**
  Drawer gets a new «آخرین یادداشت داخلی» tile (above tickets) that
  links into the tasks tab pre-selected. Profile page gets a clickable
  callout right under the header. Both fetch
  `/api/tasks?customerId=X&limit=1`. Files:
  `frontend/src/components/CustomerDrawer.tsx`,
  `frontend/src/app/dashboard/customer/[id]/page.tsx`.

### Fix: page-wide stacking — dropdowns AND modals both visible

Iteration on the earlier dropdown-z-index fix. Bumping
`body > header` to `z-index:30` did unblock the staff menu /
notification bell, but it also pushed the entire header above main —
so fullscreen modals inside main (e.g. «یادداشت جدید» create dialog)
ended up painted behind the header tabs and stat cards.

Real root cause: `body > *{position:relative;z-index:1}` was creating
sibling stacking contexts for `<header>` and `<main>`, so neither
side's children could overlay the other. That rule existed only to
keep regular content above the gradient pseudo-elements at
`z-index:0`.

Fix: dropped the `body > *` wrapper rule and the header override
entirely. Instead applied `isolation:isolate` to `<body>` and moved
the gradient pseudos to `z-index:-1`. With body's own stacking
context containing the negative-z pseudos, header and main share a
single flat stacking layer — internal `z-50` works as expected from
either side. File: `frontend/src/app/globals.css`.

### Staff username (display handle)

Support and admin accounts can now set a `username` — a short
display handle (3-30 chars, `[a-zA-Z0-9._-]`, case-insensitive
unique). This replaces the raw email everywhere staff identity is
shown: dashboard header, ticket assignee + transfer dropdown, chat
assignee + transfer dropdown, audit log actor column, audit
timeline on the customer profile page, and task author/last-edited
labels. Clients keep being identified by their real first+last
name. Fallback when no username is set: email.

Editing UI: a small dropdown menu off the avatar/name pill in the
dashboard header («ویرایش نام کاربری» + logout). Endpoint
`PATCH /api/users/me/username` (staff-only, audited). Backend
queries that include staff records (`assignedTo`, `actor`, agent
list, task users) now select the `username` column too.

Files: `backend/src/models/index.js` (User.username),
`backend/migrations/202605131400-users-add-username.js`,
`backend/src/controllers/userController.js` (`updateMyUsername`),
`backend/src/routes/users.js`,
`backend/src/controllers/{chat,ticket,stats,task}Controller.js`
(attribute lists). Frontend: new `frontend/src/lib/staff.ts`
helper, new `frontend/src/components/dashboard/StaffMenu.tsx`,
updated `TicketsPanel.tsx`, `ChatPanel.tsx`, `AuditPanel.tsx`,
`TasksPanel.tsx`, `AuditTimeline.tsx`,
`app/dashboard/page.tsx`, and `app/dashboard/customer/[id]/page.tsx`.

### Internal tasks for support coordination

New «وظایف» tab in the support dashboard for collaborative,
client-scoped internal notes. Supports/admins can open a task tied
to a specific customer + category (`kyc` | `ticket` | `chat` |
`social_trading` | `general`), edit the body collaboratively, and
exchange comments — each comment shows its author so it's clear
who said what. Tasks are fully shared (no per-task ownership) and
have a 2-state lifecycle (`open` | `closed`). Goal: replace verbal
hand-offs about specific customers with a persistent, searchable
trail.

Per-user unread tracking via a new `task_reads (task_id, user_id,
last_seen_at)` table — when a support opens a task, only their own
indicator clears; other supports still see it as unread. The tab
shows a personal unread badge; rows highlight unread ones. Socket
event `tasks:update` keeps every connected support in sync without
manual reload.

A «وظایف داخلی» section was added to `/dashboard/customer/[id]`
listing this customer's tasks with a quick-create button (prefills
the customer). Delete is admin-only; all mutations write to
`audit_logs` with `entity = 'task'`.

Files: new model trio `Task` + `TaskComment` + `TaskRead` in
`backend/src/models/index.js` and migration
`backend/migrations/202605131200-create-tasks.js`; new
`backend/src/controllers/taskController.js`,
`backend/src/routes/tasks.js`; mounted in `backend/src/server.js`.
Frontend: new `frontend/src/components/dashboard/TasksPanel.tsx`,
`frontend/src/components/dashboard/CustomerTasks.tsx`, updated
`types.ts`, `frontend/src/app/dashboard/page.tsx`, and
`frontend/src/app/dashboard/customer/[id]/page.tsx`.

## [Unreleased] - 2026-05-11

### Hard-delete a client's social trading enrollment

Support/admin can now completely remove a client from a provider
(not just suspend). New endpoint
`DELETE /api/social-trading/user/:userId/:providerId` destroys the
`SocialTradingAccount` row, writes a `social_trading.remove` audit
entry (with a snapshot of the row), and emits the dashboard refresh
event. Added a red «حذف» button on each per-provider editor in the
customer profile page (`/dashboard/customer/[id]`); a confirm prompt
guards the irreversible action.

Files: `backend/src/controllers/socialTradingController.js`,
`backend/src/routes/socialTrading.js`,
`frontend/src/app/dashboard/customer/[id]/page.tsx`.

## [Unreleased] - 2026-05-09

### Social-trading provider stats overhaul

Provider cards on `/social-trading` (and the admin
«ارائه‌دهندگان» editor) now show a fixed 8-stat list: Balance,
Max Drawdown (%), Winrate (%), Total Trades, Profitable Trades
(count + % of total), Losing Trades (count + % of total), Age
(days), Performance Fee (%). The previous list (Equity, Return,
Total Profit, Investors, Investors Equity, Avg Return) is dropped
from the UI; the underlying columns are kept in the DB so existing
data is preserved and the `/account/social-trading` page that
still displays `return` keeps working.

Also added a green `Verified Live Account` eyebrow above each
provider name on both the public and admin cards.

`Verified Live Account` label now sits **under** the provider
name (was above) on `/social-trading` provider cards, and the
same label was added under the provider name in the
«اشتراک‌های من» (My Subscriptions) cards. Stat values on
both card types are colored green (`#759485`) except Balance
which is blue (`#193247`); the `Verified Live Account` label
uses the same green. Added a small inline-SVG shield-with-check
icon (`#759485`) to the right of the provider name on both the
catalogue cards and the «اشتراک‌های من» cards.

«اشتراک‌های من» on `/social-trading` now shows Balance,
Max Drawdown, Winrate, Total Trades (replacing the old
Profit-this-month / Copied-Positions). Same four stats are
appended to the per-enrollment card on `/account/social-trading`
in addition to the existing Profit / Performance Fee /
Copied Positions / Return rows. Both pull provider-side stats
from the existing `providerRef` include — no API change.

- Backend model: added `winrate`, `totalTrades`,
  `profitableTrades`, `losingTrades` columns to `Provider`
  (`backend/src/models/index.js`).
- Migration `202605091200-providers-add-trade-stats.js` adds the
  four columns in production.
- `providerController.STAT_FIELDS` reduced to the 8 displayed
  stats so admin PATCH only touches active fields.
- Frontend: `frontend/src/app/social-trading/page.tsx` and
  `frontend/src/components/dashboard/ProvidersPanel.tsx`
  rewrote `STATS`, `formatStat` (handles `pctOf` → `n (x%)`),
  and the empty-draft / edit-draft shapes; added the green
  `Verified Live Account` line above the provider name in both.

## [Unreleased] - 2026-05-06

### Support dashboard — «سوشال تریدینگ» tab

New top-level tab in the support dashboard listing every social-trading
enrollment across all clients, so support can manage requests from one
place instead of opening each customer's profile. Default view is
`status=inactive` (pending requests). Filter chips: «در انتظار / فعال /
تعلیق / همه».

Each row shows customer (avatar + name + email/mobile, click → opens
drawer), provider name, balance, status chip with creation timestamp,
and quick actions:

- **تایید** (inactive → active) — uses the existing
  `PATCH /api/social-trading/user/:userId` path, so audit + client
  notification already fire from `socialTradingController`.
- **رد** (inactive → suspended) / **تعلیق** (active → suspended).
- **فعال‌سازی مجدد** (suspended → active).
- **پروفایل ←** link to `/dashboard/customer/[id]` for full management.

Also reacts to the global `panel:refresh` event (and `dashboard:update`
socket fan-out) so other agents' actions reflect live.

- Backend: new `GET /api/social-trading` (support+admin) →
  `socialTradingController.listAll` with optional `?status=` filter,
  newest-first. Reuses the existing `attachId` shape.
  (`backend/src/controllers/socialTradingController.js`,
  `backend/src/routes/socialTrading.js`)
- Frontend: `SocialTradingPanel` component, wired into
  `frontend/src/app/dashboard/page.tsx` as a new `social_trading` tab,
  added to the `Tab` union and the `switch-tab` event whitelist.
  (`frontend/src/components/dashboard/SocialTradingPanel.tsx`,
  `frontend/src/components/dashboard/types.ts`)

### Connection guide page (proxy setup for MT5 + Windows)

Added a public-facing guide page at `/connection-guide` covering proxy
setup so clients can keep accessing MT5 and the Roco client portal during
international-internet restrictions. Two tabs:

- **راهنمای اتصال به پروکسی در متاتریدر ۵** — step-by-step Tools → Options
  → Server flow with `mt5.vipalpha.space:443` (HTTP).
- **راهنمای فعال‌سازی پروکسی اختصاصی** — Windows Settings → Network &
  Internet → Proxy walkthrough using `http://mt5.vipalpha.space` port 443,
  with notes about disabling auto-detect and turning the proxy off when
  browsing other sites.

Discovery hooks:

- Prominent banner card at the top of the landing page, shown to both
  signed-out and signed-in users (`frontend/src/app/page.tsx`,
  new `ConnectionGuideBanner`).
- «راهنمای اتصال» button added to the global header on md+ screens
  (`frontend/src/components/Header.tsx`).

New file: `frontend/src/app/connection-guide/page.tsx`.

### Support — open a new ticket on behalf of a client

Support/admin can now initiate a ticket *to* a client from the customer
profile page (Account Manager). Previously support could only reply to
existing tickets.

- `POST /api/tickets` accepts an optional `clientId` when the caller is
  support/admin. The ticket is created on behalf of that user, the
  acting agent is set as `assignedToId`, status is set directly to
  `in_progress`, the client is notified (link → `/ticket`), and a
  `ticket.created_for_client` audit row is written. Client-initiated
  posts behave exactly as before.
  (`backend/src/controllers/ticketController.js`)
- New `NewTicketForCustomer` component in `/dashboard/customer/[id]`
  «تیکت‌ها» section: subject, category, body, optional attachment.
  Prepends the new ticket into the on-page list on success.
  (`frontend/src/app/dashboard/customer/[id]/page.tsx`)

## [Unreleased] - 2026-05-01

### Support dashboard — ticket search by client email / phone

Revives the deferred "item 6" search task, scoped to tickets only. Support
can now find tickets by typing part of the client's email or mobile.

- `GET /api/tickets` accepts a `q` query param. When set, the existing
  `client` include becomes `required: true` and adds an `Op.or` of
  `iLike` matches on `client.email` and `client.mobile`. Combines with
  the existing `assigned`, `category`, and pagination filters.
  (`backend/src/controllers/ticketController.js`)
- `TicketsPanel` gains a debounced (300ms) search input above the
  category chips. Resets to page 1 on each new query and threads the
  value through `load()`. (`frontend/src/components/dashboard/TicketsPanel.tsx`)

## [Unreleased] - 2026-04-30

### Backend — pre-prod hardening (migrations, error leaks, file sniff, OTP rate limit)

Four hard-essential gaps the app was carrying into production:

- **Migrations replace `sync({ alter: true })` in prod.** Boot now branches
  on `NODE_ENV`: dev keeps `sync({ alter: true })` for fast iteration;
  prod runs `sync({ alter: false })` (creates missing tables, never
  alters existing ones) followed by umzug-managed migrations from
  `backend/migrations/`. New `src/migrate.js` exposes `runMigrations()`
  for boot-time use and a CLI (`node src/migrate.js up|down|status`).
  Three new npm scripts: `migrate`, `migrate:status`, `migrate:down`.
  State tracked in `sequelize_meta`. `migrations/README.md` documents
  the workflow. From now on, every model change must be paired with a
  migration file.
- **500 responses no longer leak `e.message` in production.** New
  `src/lib/errors.js` exports `serverError(res, e, fallback)`; in prod
  it returns a generic Persian "internal error" message, in dev it
  echoes `e.message` for debugging. All 23 inline
  `res.status(500).json({ error: e.message })` callsites across nine
  controllers (`auth`, `client`, `passwordReset`, `kyc`,
  `socialTrading`, `provider`, `user`, `stats`, `wallet`) replaced
  with `serverError(res, e)`. Health-check 503 left as-is — its body
  is operational signal.
- **Magic-byte sniff actually works now.** `middleware/fileValidator.js`
  was using a v17/ESM API call (`fileTypeFromBuffer`) on the v16/CJS
  package, then swallowing the resulting `TypeError` in a bare
  try/catch — i.e. silently a no-op. Rewrote to use the v16 API
  (`FileType.fromBuffer`), reject any file whose detected MIME isn't
  in an explicit allow-list (png/jpeg/webp/pdf), and clean up the
  uploaded file on rejection. doc/docx are skipped (their magic bytes
  overlap with generic ZIP/OLE; we trust multer's MIME there). Wired
  into both KYC upload routes (`submit`, `resubmit`) and the ticket
  upload routes (`create`, `reply`).
- **`/auth/verify-otp` was unrate-limited.** Anyone could brute-force
  OTP codes once the corresponding `send-login-otp` had been issued.
  Added `loginLimiter` (5 attempts / 15 min / IP) — same cap used by
  the other auth endpoints.

### Auth — "remember me" + profile lands on social trading

- `/account` now redirects to `/account/social-trading` instead of
  `/account/settings`. Returning users see their providers/positions
  first; settings is still one tap away in the tab bar.
  File: `frontend/src/app/account/page.tsx`.
- **«مرا به خاطر بسپار»** checkbox added to `/login` (support) and to
  the email-login form on `/client-login`. The phone-OTP form does not
  expose the option — OTP login defaults to persistent storage as
  before. Defaults to checked,
  preserving today's behavior. When unchecked the JWT is stored in
  `sessionStorage` instead of `localStorage` — it's cleared the moment
  the browser tab closes. `setToken(t, remember)` now picks the right
  store and clears the other; `getToken` reads either; `clearToken`
  wipes both. Existing in-app callers (credential self-update etc.)
  default to `remember=true` so behavior is unchanged for them.
  Files: `frontend/src/lib/api.ts`, `frontend/src/app/login/page.tsx`,
  `frontend/src/app/client-login/page.tsx`.

### Social Trading — fill the empty space

After the deposit/withdraw/wallet sections were pulled, the page felt
hollow. Added two new blocks:

- **«اشتراک‌های من» strip** at the top, only when the user has any
  enrollments. Compact 3-column grid with provider name, status chip,
  Balance, Profit (this month), and Copied Positions. A «مدیریت کامل ←»
  link routes to `/account/social-trading` for the full editor.
- **"How it works" 3-step block** + **FAQ** (4 collapsible items) +
  **risk-disclosure alert** at the bottom. Static content — covers
  enrolment / deposit / fee mechanics, balance update cadence,
  multi-provider, withdrawal path, and the no-guaranteed-returns
  disclaimer.

The Enrollment type now reads `balance`, `profitThisMonth`,
`copiedPositions`, and `providerRef.name` from `/api/social-trading/me`
(fields already populated by the CL3.1 backend changes).
File: `frontend/src/app/social-trading/page.tsx`.

### Social Trading — slim down to provider catalogue only

The standalone `/social-trading` page no longer hosts deposit, withdraw,
or wallet-management UI — those concerns now live exclusively on
`/wallet/deposit` and `/wallet/withdraw` (where the new method tabs and
`source` toggle already cover the social-trading source). The page now
shows the provider catalogue + a footer line linking to the wallet
pages. Removes the `useWalletData` dependency and the
`DepositSection` / `WithdrawSection` / `AddWalletSection` imports.
File: `frontend/src/app/social-trading/page.tsx`.

`AddWalletSection` is now shown unconditionally under the crypto tab on
both `/wallet/deposit` and `/wallet/withdraw` (previously only rendered
when no wallet existed). The component already handles both states —
create form when missing, read-only summary + "send ticket to change"
when present — so users can manage their wallet directly from the same
flow they use to deposit/withdraw.

### Client Profile — "increase balance" shortcut on wallet tab

Added an «افزایش موجودی ←» button next to the platform balance figure on
`/account/wallet`. Routes to `/wallet/deposit` so users can top up
without first navigating away from the profile area.
File: `frontend/src/app/account/wallet/page.tsx`.

### Wallet — TCFlex + Exchange deposit/withdraw methods

`/wallet/deposit` and `/wallet/withdraw` now have a method-tab selector
above the existing source toggle. Existing USDT-crypto flow is unchanged
— it's just one method among several now.

- **Deposit methods**: USDT (کریپتو) — existing; **TCFlex** —
  external-link button to a placeholder URL with a clear disclaimer that
  the method only works for users who already had a TCFlex account
  *before* the internet restrictions; **Exchange** — amount input that
  routes the user to `/ticket?category=deposit&...` with subject and
  body prefilled, so support can take over from there.
- **Withdraw methods**: USDT (کریپتو) — existing; **Exchange** — same
  amount → prefilled ticket flow as deposit, but routes to
  `/ticket?category=withdraw&...`. TCFlex is intentionally absent here —
  user spec said TCFlex is deposit-only.
- Both new methods work for both `platform` and `social_trading`
  sources via the existing source toggle. Files:
  `frontend/src/components/WalletSections.tsx` (new
  `TCFlexDepositSection` + `ExchangeSection`),
  `frontend/src/app/wallet/deposit/page.tsx`,
  `frontend/src/app/wallet/withdraw/page.tsx`.
- The TCFlex URL is a placeholder (`https://tcflex.example.com`) until
  the real one is supplied — single constant `TCFLEX_URL` at the top of
  `WalletSections.tsx`.

### Client Profile — social trading per-enrollment stats

The client's «اشتراک‌های من» cards on `/account/social-trading` now show
the stats the user actually cares about: balance, profit (this month vs.
previous month), performance fee (this month vs. previous month), copied
positions, and the provider's return %. The old `pnl` and `age (days)`
rows are gone — `pnl` is fully replaced by the two profit fields.

- **Model** (`backend/src/models/index.js`): added
  `profitThisMonth`, `profitPrevMonth`, `feeThisMonth`, `feePrevMonth`
  (DECIMAL 20,8) and `copiedPositions` (INTEGER) to
  `SocialTradingAccount`. The legacy `pnl` column stays in the DB so we
  don't lose data already entered, but it is no longer surfaced in the
  UI.
- **API** (`socialTradingController.js:updateByUserId`): the support
  PATCH endpoint accepts the five new fields. Audit `before/after`
  snapshots include them so AM7's audit timeline stays meaningful.
- **Client UI** (`frontend/src/app/account/social-trading/page.tsx`):
  replaced the Balance / P/L / Performance Fee / Age stats with the
  new five. Return is read from `providerRef.return` (provider-level,
  per spec).
- **Support UI** (`frontend/src/app/dashboard/customer/[id]/page.tsx`,
  `SocialEditor`): per-enrollment editor lost its `pnl` field and
  gained five new inputs (the four monthly figures in a 2-col grid +
  copied-positions). Read view shows them too. Notes still survive.

### Client Profile — pre-prod hardening pass

Closes the security and UX gaps flagged after CL1 shipped. Email-OTP
remains the one acknowledged deferral.

Security:
- **Wallet address change now requires the current password.**
  `PATCH /api/wallet/me` (`walletController.js:updateMine`) bcrypt-
  compares before persisting any address change. Network-only
  changes still pass without it. The address is the highest-value
  field on the platform, so we treat it like a credential.
- **Credential self-update force-logs-out other sessions.**
  `updateMyCredentials` now emits `auth:invalidate` to the user's
  socket room (matching the AM3 admin pattern). The session that
  initiated the change suppresses the broadcast for itself by
  setting `auth_self_change` on `sessionStorage` immediately
  before the request — `handleAuthInvalidate` in `lib/api.ts`
  consumes that flag exactly once.
- **Rate limit on `/me/credentials/mobile-otp`** — 3 requests per
  hour per IP. Each call costs an SMS to a number the requester
  picked, so the cap is tight.
- **birthDate validation** in `updateMyProfile` rejects future
  dates and ages > 120 — matches the KYC submit-time validation.

UX:
- Confirmation prompts on email change, mobile change, and
  wallet address change. `window.confirm` for v1; a styled modal
  is a future polish.
- Header «حساب کاربری» link is now visible on mobile (dropped
  the `hidden sm:inline-flex` classes).
- `Loading` spinner replaces plain "در حال بارگذاری…" text on
  every `/account/*` tab.
- Wallet tab inlines a "register your wallet" form when the user
  has none, instead of bouncing to `/social-trading`.
- Confirmation prompt before social-trading enrollment.

### Client Profile CL1 — self-serve credentials editor

Closes the CL bundle. Clients can now change their own email,
mobile, and password from the «حساب کاربری» tab. Each path has a
gate proportional to its risk:

- All three actions require the **current password** as the
  base gate.
- **Mobile change** also requires an **SMS OTP** to the new
  number, reusing the existing `OtpCode` table and Hamkaran
  sender. Two-step flow: POST `/me/credentials/mobile-otp` (sends
  the code) → PATCH `/me/credentials` (commits with the code).
- **Email change** sends a security email to the **old** address
  announcing the change — primary anti-takeover signal in the
  absence of email-OTP infra. Email-OTP-to-new-address is
  intentionally deferred (would require an OtpCode schema change
  to support a non-mobile channel; tracked as a future item).

Backend:
- **`backend/src/controllers/userController.js`** — added
  `requestMobileChangeOtp` and `updateMyCredentials`. The latter
  handles all three credential paths in one call (the client
  sends only the field(s) it wants to change), audits as
  `user.credentials.self_update` with `before`/`after` and
  `userId` in `details`, fires a security notification to the
  user, and returns a freshly-signed JWT in the response. Token
  reissue is defensive — the current payload is just `sub`+`role`
  so it's not strictly necessary, but it keeps the door closed if
  the payload ever grows to include email/mobile.
- **`backend/src/routes/users.js`** — `POST /api/users/me/credentials/mobile-otp`
  and `PATCH /api/users/me/credentials`.

Frontend:
- **`frontend/src/app/account/settings/page.tsx`** — three
  independent edit blocks (email / mobile / password) so each
  flow stands alone. Mobile uses a two-stage form (request →
  verify). On success, the new token is written via `setToken`
  so the session stays valid.

### Client Profile CL6 — dropped

Decided not to expose an audit timeline on the client side after
all — clients don't need it, and removing it shrinks the surface
area we have to think about for the security/credentials work in
CL1.

- Removed `frontend/src/app/account/activity/`.
- Removed the «فعالیت» tab from `frontend/src/app/account/layout.tsx`.
- Removed `auditMine` from `backend/src/controllers/userController.js`
  and the `GET /api/users/me/audit` route.
- **Kept** `frontend/src/components/AuditTimeline.tsx` and the
  Persian labels for `user.profile.self_update` /
  `wallet.self_update` — the support-side customer page still
  uses the extracted component, and self-update rows still show
  up there with proper labels even though the client can no
  longer see their own activity.

### Client Profile CL3 — social trading subscriptions tab

The «معاملات اجتماعی» tab is now functional. Personal-stats view
of the client's own enrollments, plus a "available providers"
catalogue for opening new ones. Reuses existing endpoints
(`/api/providers`, `/api/social-trading/me`, `/me/enroll`) — no
backend changes.

- **`frontend/src/app/account/social-trading/page.tsx`** —
  replaced the stub.
  - KYC-gated; non-approved users see a CTA to the KYC tab.
  - "اشتراک‌های من" card lists enrollments with status chip,
    `balance`, `pnl`, the provider's `performanceFee`, and age in
    days derived from `createdAt`.
  - "ارائه‌دهندگان قابل انتخاب" filters out already-enrolled
    providers and shows return / performanceFee / ageDays. The
    «افتتاح حساب» button posts to `/me/enroll` and reloads.
  - Footer link to `/social-trading` for deposit/withdraw, since
    that page remains the source of truth for funding flows.

### Client Profile CL5 — KYC status tab

The «احراز هویت» tab is now functional. Read-only view of the
client's own KYC status, with the right CTA per state. Reuses
the existing `/api/kyc/mine` endpoint and the existing `/kyc`
resubmit flow — no new backend.

- **`frontend/src/app/account/kyc/page.tsx`** — replaced the
  stub. State-driven layout:
  - `not_submitted` → CTA to start KYC.
  - `pending` → calm "in review" copy.
  - `rejected` → rejection reason in an alert + «اصلاح و ارسال
    مجدد» button to `/kyc`.
  - `approved` → reviewed-at date + a "contact support to change"
    note.
  - For any submitted state, a second card surfaces the data
    captured (name, nationalId, birthDate, country, email,
    address) plus thumbnails for the three uploaded docs that
    open the full image in a new tab.

### Client Profile CL4 — self-serve wallet editor

The «کیف پول» tab is now functional. Clients can edit their own
withdrawal `network` + `address`. `platformBalance` and `notes`
remain support-only (via the existing AM2 endpoint), since those
are pasted in from off-platform reconciliation.

- **`backend/src/controllers/walletController.js`** — new
  `updateMine`. KYC-approved gate, validates network against the
  enum and address length ≥ 8, refuses if no wallet exists yet
  (the user must POST first via the existing `createMine`).
  Audits as `wallet.self_update` with `userId` in `details`. On
  any address change, fires a `security` notification to the
  user — so a compromised account can't quietly redirect their
  withdrawals without leaving a trail.
- **`backend/src/routes/wallet.js`** — new `PATCH /api/wallet/me`.
- **`frontend/src/app/account/wallet/page.tsx`** — replaced the
  stub. Two cards: read-only platform balance, and an
  edit-in-place address card with a security-warning footer.
  Falls back to a "create one in /social-trading" prompt when no
  wallet exists yet.

### Client Profile CL2 — self-serve profile editor

The «اطلاعات شخصی» tab is now functional. Clients can edit their
own profile fields. Anything that was verified during KYC
(firstName, lastName, nationalId, birthDate) is locked once
`kycStatus = 'approved'` — only support can change those, via the
existing AM4 endpoint.

- **`backend/src/controllers/userController.js`** — new
  `updateMyProfile`. Same field whitelist and validation as the
  support-side `updateProfile`, but operates on `req.user.id` and
  rejects KYC-locked fields with 403 once approved. Audits with
  `action: 'user.profile.self_update'` and includes `userId` in
  `details` so the AM7 timeline picks it up. No notify (the actor
  is the user themselves).
- **`backend/src/routes/users.js`** — new `PATCH /api/users/me/profile`,
  declared before the `/:id/profile` route to avoid `:id` matching
  the literal `'me'`.
- **`frontend/src/app/account/profile/page.tsx`** — replaced the
  stub with a full form. Locked fields show a "(قفل‌شده)" suffix
  and `disabled` styling when KYC is approved. Only changed fields
  are sent in the PATCH body.

### Client Profile CL0 — `/account` scaffolding

Foundation for a client-facing account area that mirrors the
support-side AM workbench but is scoped to the logged-in user.
Pure scaffolding — no per-tab functionality yet; CL1–CL6 will fill
the tabs in.

- **`frontend/src/app/account/layout.tsx`** — auth guard (redirects
  non-clients out, unauthenticated to `/client-login`), shared
  header, and a horizontal tab nav reusing the existing `.tab` style.
  Tabs: حساب کاربری / اطلاعات شخصی / معاملات اجتماعی / کیف پول /
  احراز هویت / فعالیت.
- **`frontend/src/app/account/page.tsx`** — redirects to
  `/account/settings` so `/account` always lands somewhere concrete.
- **`frontend/src/app/account/{settings,profile,social-trading,wallet,kyc,activity}/page.tsx`**
  — placeholder cards per tab.
- **`frontend/src/components/Header.tsx`** — added a «حساب کاربری»
  button next to `WalletWidget`, visible only when `userRole === 'client'`.

## [Unreleased] - 2026-04-29

### Account Manager AM7 — audit timeline on profile page

Closes the AM bundle: surface every audit row that involves this
customer, in one place. Reads cleanly because AM1–AM4/AM8 already
seeded `details.userId` and `before/after` snapshots into the audit
log on every mutation.

- **`backend/src/controllers/userController.js`** — new
  `auditHistory` action. Filters with `entity = 'user' AND
  entityId = :id` ∪ `details.userId = :id` (Postgres JSONB
  containment via Sequelize), DESC by `createdAt`, paginated, with
  the actor joined.
- **`backend/src/routes/users.js`** — new
  `GET /api/users/:id/audit`, support+admin.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** —
  replaced the AM7 placeholder with `AuditTimeline`. Each row
  shows a Persianized action label, the actor's name + role, and
  a relative timestamp; click expands a pretty-printed
  `details` JSON dump.

### Account Manager AM3 — admin credentials editor + force-logout

Lets an admin change a customer's email and/or mobile from the
profile page. Forces the target's active sessions to log out via a
new `auth:invalidate` socket event, since JWT only carries `sub`
and stale tokens would otherwise keep working.

- **`backend/src/controllers/userController.js`** — new
  `updateCredentials` action. Validates email format and the
  `09xxxxxxxxx` mobile pattern, runs uniqueness checks against other
  users (409 on conflict), audits `{ before, after }` of `{ email,
  mobile }`, fires a `notify` of type `security` to the user, and
  emits `auth:invalidate` to that user's `user:<id>` room (which
  every authenticated socket auto-joins on connect).
- **`backend/src/routes/users.js`** — new
  `PATCH /api/users/:id/credentials`, **admin-only**.
- **`frontend/src/lib/api.ts`** — new `handleAuthInvalidate` helper
  that clears the local token, sets a `credentials_changed`
  sessionStorage flag, and bounces the browser to `/client-login`.
- **Frontend socket call sites** — `dashboard/page.tsx`,
  `NotificationBell.tsx`, `dashboard/ChatPanel.tsx`,
  `dashboard/TicketsPanel.tsx`, `app/chat/page.tsx`,
  `app/ticket/page.tsx`, and `dashboard/customer/[id]/page.tsx` now
  all subscribe to `auth:invalidate` and call the helper. Wherever a
  user holds a live socket, they get bounced immediately.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — new
  `CredentialsBlock` rendered as «اطلاعات ورود» section, only when
  `me.role === 'admin'`. Shows current email/mobile read-only by
  default; «ویرایش» exposes the form with a warning banner. Save
  goes through a confirmation modal that diffs old → new before
  POSTing.

### Account Manager AM8 — KYC re-trigger from profile page

Lets support flip a customer's KYC back to «رد‌شده» with a reason, so
the client gets the same «اصلاح و ارسال مجدد» prompt they'd get from a
fresh review-reject. Frontend-only — uses the existing
`POST /api/kyc/:id/review` path, which already handles audit, the
`User.kycStatus` flip, the dashboard socket event, and the
notification.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static «مدارک KYC» grid with a `KycBlock` component:
  - Shows the same three documents.
  - Adds a status line («وضعیت: … · «دلیل»») and a «درخواست اصلاح KYC»
    button (disabled when the latest KYC row is already `rejected` or
    when no submission exists).
  - Modal asks for a reason (required, shown to the client) and POSTs
    `decision: 'rejected'` to the existing review endpoint. Updates
    local user/kyc state on success.

### Account Manager AM6 — inline chat actions on profile page

Brings the chat workflow to the customer profile page: live message
stream, accept-if-unassigned, and a send box that respects the new
acceptance gate. Mirrors the dashboard «چت‌ها» tab; does not replace
it.

- **`backend/src/controllers/chatController.js`** — new `byClient`
  action: returns the most recent room for a client (preferring
  non-closed) with both `client` and `assignedTo` joined.
- **`backend/src/routes/chat.js`** — new
  `GET /api/chat/rooms/by-client/:clientId` route, support+admin only.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static "آخرین پیام‌های چت" list with a `ChatBlock` component:
  - Connects Socket.IO and joins the customer's room (`= customerId`).
  - Renders «پذیرش» when there is no assignee.
  - Renders the send box only when the agent is assigned (admin
    bypasses); otherwise shows the same gate copy used in the
    dashboard chat panel.
  - Handles `chat:denied` events from the socket and surfaces the
    server's reason inline.
  - Auto-scrolls on new messages and dedupes by id.

### Acceptance gate — support must accept before replying

Tightens the assignment rule so a support agent cannot reply to a
ticket or send a chat message until they have accepted (or been
assigned) the conversation. Admin still bypasses. Previously the
guards only blocked support from acting on conversations *owned by
another agent* — unassigned ones were a free-for-all.

- **`backend/src/controllers/ticketController.js`** — `reply` now
  rejects support requests when `assignedToId !== req.user.id`,
  including the unassigned (`null`) case. Admin and the client are
  unaffected. Error message differentiates "no owner yet" vs
  "owned by another agent".
- **`backend/src/sockets/chat.js`** — `message` handler looks up the
  `ChatRoom` for the target `clientId`; if the sender is `support`
  and isn't the assigned agent, the message is dropped and a
  `chat:denied` event is emitted to the sender.
- **`frontend/src/components/dashboard/ChatPanel.tsx`** — `canReply`
  no longer treats an unassigned room as repliable. The empty-state
  copy now says «برای پاسخ، ابتدا چت را پذیرش کنید» when there's no
  assignee, and keeps the older «اختصاص به کارشناس دیگر» when there
  is.
- **`frontend/src/components/dashboard/TicketsPanel.tsx`** —
  same shape: `canReply` requires self-assignment or admin.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** —
  `TicketCard.canAct` requires self-assignment or admin; the
  pre-existing «پذیرش» button still renders for unassigned tickets,
  so the workflow is "accept → reply" rather than a hard block.

### Account Manager AM5 — inline ticket actions on profile page

Adds quick ticket workflow on the customer profile page (in addition
to the dashboard «تیکت‌ها» tab — does not replace it). Reuses the
existing ticket endpoints; no backend changes.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the static ticket list with `TicketCard`. Each card collapses to
  subject + assignee + status chip + a «باز کردن» link to the full
  dashboard view; expanded, it exposes «پذیرش» on unassigned tickets,
  status-change buttons (`in_progress` / `escalated_tech` /
  `resolved` / `closed`), a transfer select (other agents), and a
  quick-reply textarea with the «یادداشت داخلی» toggle. Honors the
  same assignment guard as `TicketsPanel`: tickets owned by another
  agent render read-only for non-admins. Reply uses `FormData` to
  match the multer-backed `/reply` route.
- Loaded the agent list once on mount via `/api/chat/agents` so the
  transfer select doesn't refetch per ticket.

### Account Manager AM4 — profile fields editor

Edit the customer's identity fields (firstName, lastName, nationalId,
gender, birthDate, country, address, rocoAccountNumber) from the new
profile page. Support+admin only.

- **`backend/src/routes/users.js`** — new
  `PATCH /api/users/:id/profile` route, gated to `support` and `admin`.
- **`backend/src/controllers/userController.js`** — new
  `updateProfile` action. Whitelists the eight editable fields,
  validates `gender` against the ENUM, rejects empty `firstName` /
  `lastName`, and runs a `nationalId` uniqueness check across all
  other users (409 on conflict). Audit `details` carry full
  `before` / `after` snapshots over the field set; the customer is
  notified ("اطلاعات حساب شما به‌روز شد") via the NS1 notify helper
  with type `profile`.
- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced
  the read-only «اطلاعات شخصی» grid with a `ProfileEditor` (toggleable
  view/edit, two-column form, inline error display).

### Account Manager AM2 — wallet management on profile page

Restores wallet editing (address, network, platform balance, notes) on
the new profile page, replacing the editor that was removed from the
drawer in AM0. Adds the AM cross-cutting audit and notify pattern.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced the
  read-only wallet section with a `WalletEditor` (toggleable
  view/edit, with a fallback «ایجاد» mode when the customer has no
  wallet yet). PATCHes `/api/wallet/user/:userId`.
- **`backend/src/controllers/walletController.js`** — `updateByUserId`
  now snapshots `before` and `after` (`network`, `address`,
  `platformBalance`, `notes`) into the audit `details` instead of
  echoing the raw request body. When `platformBalance` changes (or a
  wallet is created with a non-zero balance), the customer is notified
  via the NS1 notify helper with type `wallet`. Network validation
  moved up so it runs even on first-create.

### Account Manager AM1 — per-provider social trading editors

Replaces the single-row editor (which assumed one Hayati enrollment) with
one editor per `socialAccounts` row on the new profile page. Drops the
last residue of the legacy `provider` ENUM column on
`SocialTradingAccount`, completing the multi-provider migration started
in ST1–ST5.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** — replaced the
  read-only social trading section with a `SocialEditor` rendered per
  enrollment, titled by `providerRef.name`. Supports editing
  status / balance / pnl / notes, plus quick «تایید» (→ `active`) and
  «رد» (→ `suspended`) buttons on `inactive` rows.
- **`backend/src/controllers/socialTradingController.js`** —
  `updateByUserId` now requires `providerId`; legacy `provider: 'hayati'`
  fallback removed. Audit `details` now carries `{ before, after }`
  snapshots of `status`, `balance`, `pnl`, `notes` per the cross-cutting
  AM rule. `enrollMine` no longer falls back to "first provider" on
  empty body — `providerId` is required.
- **`backend/src/models/index.js`** — dropped the legacy `provider`
  ENUM column from the `SocialTradingAccount` model. `providerId` is
  now `allowNull: false`. `bootstrapProviders` runs an idempotent
  `ALTER TABLE ... DROP COLUMN IF EXISTS provider` and drops the
  matching enum type so the schema converges on first boot.

### Account Manager AM0 — profile page scaffold

Foundation for the per-customer profile workbench. Drawer remains as a
quick peek; deeper work moves to a dedicated, bookmarkable page.

- **`frontend/src/app/dashboard/customer/[id]/page.tsx`** (new) —
  read-only sectioned profile (شخصی / KYC / کیف‌پول / سوشال تریدینگ /
  تیکت‌ها / چت / تاریخچه عملیات). Pulls from existing endpoints
  (`/api/users/:id`, `/api/kyc/user/:userId`, `/api/wallet/user/:userId`,
  `/api/social-trading/user/:userId`, `/api/tickets`, `/api/chat/:room`).
  Auth-gated to `support`/`admin` like the dashboard. The «تاریخچه
  عملیات» section is a placeholder until AM7.
- **`frontend/src/components/CustomerDrawer.tsx`** — trimmed to a
  read-only summary. Removed the inline `WalletEditor` and
  `SocialTradingEditor`. Added a primary «مدیریت پروفایل ←» button at
  the top that closes the drawer and routes to
  `/dashboard/customer/[id]`. Also switched the user/KYC fetch from
  scanning all KYC submissions to direct `/api/users/:id` +
  `/api/kyc/user/:userId` calls.
- Editors will return on the profile page in AM1 (per-provider social
  trading) and AM2 (wallet management) — they are intentionally absent
  here so the workbench is the only place to mutate.

### Notifications system rewrite (NS1–NS7)

Replaces the old `NotificationBell` (2-min polling + sticky
`sessionStorage` dismissals + no per-event detail) with a real
backend-backed notification system. Click marks an item *read* — the
underlying entity stays in its own queue (tickets / chats / KYC /
social-trading) until handled there. A read-history tab («تاریخچه»)
preserves items so a too-fast dismiss is recoverable. Live-verified
end-to-end against the dev backend: a client POST `/api/tickets` fires
`notify()` and the support user sees the row via
`GET /api/notifications`.

- **`backend/src/sockets/chat.js`** — every authenticated socket now
  auto-joins `user:<id>` on connect, giving `notify()` a personal
  fan-out target. Also wired chat triggers in the `message` handler:
  pending room → all support+admin, active room → assigned agent,
  support reply → client.
- **`backend/src/models/index.js`** — added `Notification` model
  (`userId, type, title, body, entityType, entityId, link, readAt`)
  with composite indexes on `(user_id, read_at)` and
  `(user_id, created_at)`, plus the `User.hasMany(Notification)`
  association.
- **`backend/src/lib/notify.js`** (new) — `notify({ userIds, type,
  title, body, entityType, entityId, link })` helper that bulk-inserts
  rows and emits `notification:new` to each `user:<id>` room. Exposes
  `staffUserIds()` for fan-out and `setIo()` so server.js can hand it
  the live io instance. Errors are logged but never thrown — a
  notification failure must not break the originating request.
- **`backend/src/controllers/notificationController.js`** (new) —
  `GET /api/notifications?unread=1&limit&offset` returns rows + an
  `unread` count, `POST /:id/read`, `POST /read-all`. All routes
  scoped to `req.user.id` so a user can only see/mutate their own.
- **`backend/src/routes/notifications.js`** (new) +
  **`backend/src/server.js`** — route mounted at `/api/notifications`
  and `setIo(io)` wired after `attachChat`.
- **`backend/src/controllers/ticketController.js`** — fan-out on
  ticket create (all staff), reply-as-client (assigned support, or all
  staff if unassigned), reply-as-staff (the ticket's client). Internal
  notes skip the fan-out.
- **`backend/src/controllers/kycController.js`** — fan-out on submit
  and resubmit (all staff), and on review decision the client gets a
  notification with link to `/kyc` (rejected) or `/` (approved).
- **`backend/src/controllers/socialTradingController.js`** — fan-out
  to staff on a freshly-created enrollment (uses `findOrCreate`'s
  `wasCreated` flag to skip idempotent re-enrolls). On status
  transitions to `active`/`suspended`, the enrolled client gets a
  notification linking to `/social-trading`.
- **`frontend/src/components/NotificationBell.tsx`** — rewritten.
  Loads `/api/notifications` on mount, subscribes to
  `notification:new` over socket.io (so updates are instant, not
  2-min polled). Two tabs: «جدید» (unread, with count) / «تاریخچه»
  (read). Click → `POST /:id/read` then navigate to `link`.
  «پاک کردن همه» → `POST /read-all`. Uses `playDing()` from
  `lib/notify.ts` for the audio cue.
- **`pending-work.md`** — NS1–NS7 marked done; the "Active" block
  retired.

### Social trading providers — UI density pass

User feedback after ST4/ST5: cards ate too much vertical space and
labels weren't strictly aligned with their numbers. Tightened both the
client browse and the support panel:

- **`frontend/src/app/social-trading/page.tsx` &
  `frontend/src/components/dashboard/ProvidersPanel.tsx`** — replaced
  the 5-column "label-on-top / value-below" stat grid with a single
  `<dl>` of label-left / value-right rows separated by hairlines.
  Same component shape on both sides. Outer catalogue now uses
  `grid md:grid-cols-2` so two providers fit per row on desktop. The
  support edit form spans both columns (`md:col-span-2`) so its 10
  inputs stay readable.
- Stat formatter now uses `toLocaleString('en-US', …)` so big numbers
  render with thousands separators (`1,234,567`) and percentages keep
  their two decimal places aligned.

### Social trading providers — client browse page (ST4)

Replaces the single-provider summary on `/social-trading` with a real
catalogue so clients can compare providers before enrolling.

- **`frontend/src/app/social-trading/page.tsx`** — rewritten. KYC gate,
  intro, footer disclaimers all preserved. The summary card is gone;
  in its place a "ارائه‌دهندگان" section lists every provider as a
  card showing all 10 stats (English labels, LTR mono digits) plus
  either an "افتتاح حساب" button (not enrolled) or a status chip
  ("در انتظار تایید" / "فعال" / "معلق") if the user already has an
  enrollment. Enroll posts `{ providerId }` directly — the legacy
  empty-body path on the backend is no longer exercised by this page.
  Deposit/withdraw sections kept underneath; their `disabled` /
  `socialTradingActive` flags are now driven by `accounts.some(active)`
  so a user with multiple enrollments still gets the right gating.
  Per-provider deposit/withdraw routing remains future work.

### Social trading providers — dashboard tab (ST5)

Adds a support+admin "ارائه‌دهندگان" tab so the catalogue can be
managed from the UI. Without this there's nothing to seed real
provider data with for the upcoming client-side rebuild (ST4).

- **`frontend/src/components/dashboard/types.ts`** — extended the
  `Tab` union with `'providers'`.
- **`frontend/src/components/dashboard/ProvidersPanel.tsx`** — new
  file. Renders one card per provider with the 10 stat fields in a
  responsive grid; English column labels per spec, Persian buttons.
  "+ افزودن" opens an inline new-provider form at the top; "ویرایش"
  swaps the card with an inline edit form for that provider; "حذف"
  uses `confirm()` and surfaces the backend's 409 message via `alert`.
  Listens for `panel:refresh` with detail `'provider'` or `'all'` so
  cross-agent edits over socket refresh the list.
- **`frontend/src/app/dashboard/page.tsx`** — registered the new tab
  in the tab strip (between "کاربران" and the admin-only audit log)
  and routed it to `<ProvidersPanel />`. Added `'providers'` to the
  `switch-tab` event allow-list.

### Social trading providers — enroll/update by providerId (ST3)

Switches the per-user enrollment flow from the hard-coded `hayati` ENUM
to the new `Provider` FK so a user can be enrolled in several providers
at once. The legacy `provider` ENUM column is still on the row (kept
until ST5) but is no longer the source of truth.

- **`backend/src/models/index.js`** — moved the `SocialTradingAccount`
  unique index from `(user_id, provider)` to `(user_id, provider_id)`.
  `bootstrapProviders()` now also drops the obsolete index by name
  (sequelize `sync({alter})` doesn't drop replaced indexes).
- **`backend/src/controllers/socialTradingController.js`** — rewritten:
  - `getMine` returns `{ accounts, account }` with `Provider` eagerly
    loaded as `providerRef`. The singular `account` alias is preserved
    for `WalletWidget` and `useWalletData` callers — drops in ST4.
  - `enrollMine` requires `providerId`, validates against `Provider`,
    upserts via `findOrCreate` so repeats are idempotent. Empty body
    falls back to the first provider (back-compat for the current
    `/social-trading` enroll button — removed once ST4 rewrites it).
  - `getByUserId` eagerly loads `providerRef`.
  - `updateByUserId` prefers `providerId`. For one-version back-compat
    with the existing `CustomerDrawer` (which sends `provider:'hayati'`),
    the legacy ENUM key is mapped to the seed Provider by name.
- Smoke-tested live: multi-enroll, idempotent enroll, 404 on bad id,
  legacy PATCH path, providerId PATCH path. Old unique index confirmed
  dropped from `pg_indexes`.

### Social trading providers — CRUD API (ST2)

REST surface for the new `Provider` catalogue. Reads are open to any
authenticated user (clients need them to render the browse page);
writes are gated to support/admin and audit-logged.

- **`backend/src/controllers/providerController.js`** — new file.
  `list`, `getOne`, `create`, `update`, `remove`. Picks only the
  whitelisted stat fields from request bodies. `remove` blocks with
  409 if any `SocialTradingAccount` references the provider, so we
  never silently lose user enrollments. Audit + dashboard socket emit
  on every write (`provider.create` / `.update` / `.delete`).
- **`backend/src/routes/providers.js`** — new file. `GET /` and
  `GET /:id` need only `auth`; `POST /`, `PATCH /:id`, `DELETE /:id`
  add `requireRole('support', 'admin')`.
- **`backend/src/server.js`** — mounted `/api/providers`.
- Smoke-tested all five routes against the running dev server: list
  returns the seed Hayati row; create/get/patch round-trip the full
  stat sheet; delete works on unreferenced providers; delete on the
  seed (which has 1 enrollment) returns 409 as designed.

### Social trading providers — schema (ST1)

Groundwork for multi-provider social trading. Adds a real `Provider`
catalogue so support can manage arbitrary provider profiles instead of
the single hard-coded `hayati` ENUM value.

- **`backend/src/models/index.js`** — new `Provider` model with `name`
  plus the ten public stat columns (`equity`, `return`, `maxDrawdown`,
  `totalProfit`, `investors`, `investorsEquity`, `ageDays`,
  `performanceFee`, `balance`, `avgReturn`). Percentage fields are
  `DECIMAL(10,2)`; the rest are `INTEGER` per spec.
- `SocialTradingAccount` gained a nullable `providerId` UUID FK.
  The legacy `provider` ENUM column is kept for now and will be
  dropped after the routes/UI cutover (ST3) — this keeps existing
  data alive without a hard migration in dev.
- New `bootstrapProviders()` function (exported from `models/index.js`)
  is idempotent: ensures a `Provider` named `آقای حیاتی` exists and
  backfills `providerId` on any `SocialTradingAccount` rows still
  pointing at the legacy `provider='hayati'` ENUM.
- **`backend/src/server.js`** — calls `bootstrapProviders()` once after
  `sequelize.sync` on every boot.

### Chat list pagination (support panel)

The support chat list returned every matching room in one response and
had no pager — at scale the dashboard would slow down or blow past the
JSON payload size for `closed`. Mirrors the existing tickets pagination.

- **`backend/src/controllers/chatController.js`** — `rooms` now accepts
  `page` and `limit` query params (defaults 1 / 20), uses
  `findAndCountAll`, and returns `{ rooms, total, page, limit }`.
- **`frontend/src/components/dashboard/ChatPanel.tsx`** — added `page`
  and `total` state, sends `?page=...&limit=20`, resets to page 1 when
  the filter changes, and renders the same prev/next pager used by
  `TicketsPanel`. The audit-log jump-to lookup uses `limit=500` so it
  can still find rooms outside page 1.

## [Unreleased] - 2026-04-28

### Internal notes on tickets

- **`backend/src/models/index.js`** — added `internal` BOOLEAN (default
  `false`) on `TicketReply`. Marks a reply as a support-only note that
  must not be exposed to the client.
- **`backend/src/controllers/ticketController.js`** — `reply` now reads
  `internal` from the body when the author is support/admin and persists
  it on the new reply. Internal notes do **not** bump ticket status from
  `open` → `in_progress` (they're notes, not progress). `getOne` and
  `reply` strip `internal: true` replies from the payload when the
  requester is a client. Added `?category=` filter support to `list`.

### Dashboard refactor (support panel)

The `/dashboard` page was a 588-line monolith mixing socket wiring, KYC
review, ticket triage, chat, client search, and audit logs. Split into
focused components in `frontend/src/components/dashboard/` so each panel
owns its own state, sockets, and effects.

- **`frontend/src/app/dashboard/page.tsx`** — now ~100 lines. Owns auth
  bootstrap, dashboard socket (stats + cross-panel refresh fan-out),
  tab state, customer drawer state, and audit→panel jump routing.
- **New file `frontend/src/components/dashboard/types.ts`** — `Tab`,
  `TicketFilter`, `ChatFilter` shared types.
- **New file `frontend/src/components/dashboard/labels.ts`** — Persian
  status/category dictionaries previously inline in `page.tsx`.
- **New file `frontend/src/components/dashboard/StatCard.tsx`** —
  shared stat tile.
- **New file `frontend/src/components/dashboard/ClientName.tsx`** —
  clickable client-name pill that opens the customer drawer.
- **New file `frontend/src/components/dashboard/ThreadMsg.tsx`** —
  shared message bubble for ticket and chat threads. Renders a dashed
  elevated-color border when `internal` is true and shows the
  "یادداشت داخلی" eyebrow instead of "پشتیبانی".
- **New file `frontend/src/components/dashboard/KycPanel.tsx`** — KYC
  review queue with approve/reject and audit-log jump-to.
- **New file `frontend/src/components/dashboard/TicketsPanel.tsx`** —
  ticket triage. Filter by `pending` / `mine` / `closed`, by category,
  pagination, real-time `ticket:updated` socket, accept/transfer/status
  controls, and an "internal note" checkbox that posts the new
  `internal` flag on reply.
- **New file `frontend/src/components/dashboard/ChatPanel.tsx`** — live
  chat triage with the matching socket wiring.
- **New file `frontend/src/components/dashboard/ClientsPanel.tsx`** —
  client search.
- **New file `frontend/src/components/dashboard/AuditPanel.tsx`** —
  admin-only audit log with jump-to-entity.

### Fixes

- **`frontend/src/app/social-trading/page.tsx`** — restored the bottom
  disclaimer paragraph (withdrawal-policy reminder) that had been
  accidentally overwritten with a duplicate of the intro paragraph.
  Also normalised "سود/زیان" to "سود و زیان" in both paragraphs to
  match the rest of the copy.
- **`frontend/src/components/WalletSections.tsx`** — relabeled deposit
  network long names from chain names ("Ethereum (ERC20)" etc.) to
  asset-first ("Tether (ERC20)" etc.) so users see what they're sending,
  not what chain it rides on. Centered the network label above each QR.
  Stripped a stray trailing space from the copy-button class list.

## [Unreleased] - 2026-04-27

### Fixes

- **`backend/src/models/index.js`** — fixed boot crash when syncing
  `social_trading_accounts` unique index. Sequelize is configured with
  `underscored: true` globally, so the `userId` association becomes a
  `user_id` column, but `indexes.fields` are passed through to SQL verbatim.
  Changed the unique index from `['userId', 'provider']` to
  `['user_id', 'provider']`.

### Social Trading + Platform Wallet feature

A new client-facing feature for KYC-approved users: per-user platform wallet,
optional enrollment in a Social Trading programme (provider: آقای حیاتی),
USDT deposits via QR on three networks (ERC20/TRC20/BEP20), and withdrawals
locked to the user's first registered source wallet. All money movement is
manual through the existing ticket system. See `socialtrading.md` for full
spec and running log.

#### Backend

- **`backend/src/models/index.js`** — added `Wallet` model (one row per user;
  locked `network` ENUM erc20/trc20/bep20, locked `address`, `platformBalance`,
  `notes`) and `SocialTradingAccount` model (`provider` ENUM hayati,
  `status` ENUM inactive/active/suspended, `balance`, `pnl`, `notes`,
  unique on userId+provider). Extended `Ticket.category` ENUM with `deposit`
  and `withdraw`; added `Ticket.source` STRING for platform vs social trading.
  Added `User.hasOne(Wallet)` and `User.hasMany(SocialTradingAccount)` associations.
- **New file `backend/src/controllers/walletController.js`** — `getMine`,
  `createMine` (self-service, KYC-gated, one-shot — must ticket to change),
  `depositAddresses` (returns the three env-configured platform addresses),
  `getByUserId`, `updateByUserId` (support/admin only). Audit + dashboard
  socket emit on edits.
- **New file `backend/src/controllers/socialTradingController.js`** —
  `getMine` (auto-creates inactive row for KYC-approved users), `enrollMine`,
  `getByUserId`, `updateByUserId`. Same audit + socket pattern.
- **New files `backend/src/routes/wallet.js` and `backend/src/routes/socialTrading.js`**.
- **`backend/src/server.js`** — mounted `/api/wallet` and `/api/social-trading`.
- **`backend/src/controllers/ticketController.js`** — `create` now accepts
  and persists the new `source` field for deposit/withdraw tickets.

#### Frontend

- **`frontend/package.json`** — added `qrcode.react@^3.1.0` for QR rendering.
- **New file `frontend/src/components/WalletSections.tsx`** — shared
  `DepositSection`, `WithdrawSection`, `AddWalletSection`, plus
  `useWalletData` hook used by every page that needs wallet/social state.
- **New file `frontend/src/components/WalletWidget.tsx`** — header dropdown
  showing both balances + Deposit/Withdraw buttons (open `/wallet/deposit`
  and `/wallet/withdraw` in a new browser tab). Falls back to a
  "complete KYC" CTA when `kycStatus !== 'approved'`. Visible only to
  logged-in clients.
- **`frontend/src/components/Header.tsx`** — included `WalletWidget` in
  `SiteHeader` for `userRole === 'client'`.
- **New page `frontend/src/app/social-trading/page.tsx`** — main feature
  page. KYC gate, account summary (status, balance, PnL, 24h cadence
  notice), enroll button when no row exists, embedded
  add-wallet/deposit/withdraw sections, Iranian-providers disclaimer.
- **New pages `frontend/src/app/wallet/deposit/page.tsx` and
  `frontend/src/app/wallet/withdraw/page.tsx`** — dedicated routes opened
  from the header widget; share UI via `WalletSections` components and
  pick platform vs social_trading via a chip toggle.
- **`frontend/src/components/CustomerDrawer.tsx`** — fetches and renders
  `Wallet` and `SocialTradingAccount` data; new inline `WalletEditor`
  (network, address, platformBalance, notes) and `SocialTradingEditor`
  (status, balance, pnl, notes) for support edits via PATCH endpoints.
- **`frontend/src/app/ticket/page.tsx`** — reads `?category`, `?source`,
  `?subject`, `?body` query params on mount to pre-fill the new-ticket
  form. Categories `deposit` and `withdraw` added to the dropdown.
  Form now submits the `source` field.

#### Spec / docs

- **New file `socialtrading.md`** at project root — full spec plus a
  running, chronological log of every change made for this feature.

## [Unreleased] - 2026-04-25

### Dashboard Improvements

#### Feature 1: Clients Tab
- **New file: `backend/src/controllers/clientController.js`** — paginated client list endpoint with search by name/mobile/email/nationalId (`Op.iLike`). Excludes `passwordHash` from response.
- **`backend/src/routes/stats.js`** — added `GET /api/stats/clients` route (auth + support/admin role).
- **`frontend/src/app/dashboard/page.tsx`** — added `'clients'` to `Tab` type, new "کاربران" tab button, new `ClientsPanel` component with search input, paginated table (name, mobile, email, KYC status chip, registration date). Clicking a row opens `CustomerDrawer`.

#### Feature 2: Date/Time on List Items
- **`frontend/src/app/dashboard/page.tsx`** — KYC, Ticket, and Chat list items now display `formatMessageTime()` timestamp. Chat uses `lastAt` (last message time) with `createdAt` fallback.

#### Feature 3: Clickable Audit Log Entries
- **`backend/src/controllers/statsController.js`** — audit log endpoint now batch-fetches related entities (Ticket subject + client name, ChatRoom client name, Kyc user name) and returns them as `entityInfo` on each audit item.
- **`frontend/src/app/dashboard/page.tsx`** — `AuditPanel` rows are now clickable: clicking navigates to the corresponding tab (KYC/Tickets/Chat) and auto-selects the entity. Details column shows formatted human-readable info instead of raw JSON. Added `jumpTo` state at Dashboard level with `jumpToId`/`clearJump` props propagated to KYC and Chat panels. Ticket panel reuses existing `pendingTicketId` mechanism.

### Codebase Cleanup (Non-functional)

#### Backend

- **Removed unused `path` import** from `backend/src/controllers/kycController.js` — `require('path')` was imported but never used.
- **Removed unused `path` import** from `backend/src/controllers/ticketController.js` — same issue.
- **Added missing semicolons** in `backend/src/controllers/kycController.js` (line 6: `require('../lib/storage')`) and `backend/src/controllers/ticketController.js` (line 5: same).
- **Standardized Socket.IO variable naming** in `kycController.js` — changed `io3` to `io` in `submit()`, removed redundant `io2` declaration in `review()` (reuses existing `io` variable).
- **Standardized Socket.IO variable naming** in `ticketController.js` — changed `io0` to `io` in `create()`, changed `io3` to `io` in `setStatus()`.
- **Fixed missing null check** in `ticketController.js` `reply()` — `io.emit('dashboard:update')` on line 134 was called without checking if `io` exists (could crash if Socket.IO not initialized). Wrapped both socket emissions in a single `if (io)` block. Also added missing semicolon.

#### Frontend

- **Fixed missing semicolon** in `frontend/src/app/ticket/page.tsx` — `useRef<HTMLDivElement>(null)` was missing trailing semicolon.
- **Removed extra blank lines** in `frontend/src/app/ticket/page.tsx` — double blank line after `threadRef` declaration, trailing whitespace on line 51, trailing empty line at end of file.
- **Cleaned `tsconfig.json` excludes** — removed references to non-existent `src/components/ClientList.tsx` and `**/ClientList.tsx` from the exclude array.
