# Roco portal design system

The visual reference is https://rocobroker.com/fa. The portal remains a Persian,
RTL emergency client workspace. Brand assets and fonts are served locally.

## Typography and layout

`--font-main`: local variable Vazirmatn, weights 100–900, `font-display: swap`.
The SIL OFL license ships beside the font in `public/fonts/vazirmatn/`.
Use 700–750 for headings, 600 for navigation and labels, 400 for body copy.
Persian headings use normal shaping, no artificial italics or tracking.
Use `.mono` for tabular numbers; use `dir="ltr"` on email, addresses and identifiers.

`--content-width`: 1440px. `--content-padding`: responsive 20–40px.
`.portal-container` aligns page content; staff work areas can fill wide screens.
Readable prose stays within 720px and standalone authentication within 480px.
Spacing: `--space-1/2/3/4/6/8/12` = 4/8/12/16/24/32/48px.
Radii: `--radius-control` 8px; `--radius-panel` 12px.

## Semantic colors

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | #15191c | #f5f7f7 | Page canvas |
| `--bg-2` | #111518 | #edf1f2 | Recessed areas |
| `--surface` | #21272a | #ffffff | Panels, menus, dialogs |
| `--surface-2` | #2a3439 | #eef2f3 | Selected/hover surface |
| `--surface-3` | #374146 | #dce3e6 | Strong surface / scrollbars |
| `--ink` | #f2f4f5 | #202b30 | Main text |
| `--ink-2` | #b6c0c5 | #475b65 | Supporting text |
| `--ink-3` | #a0adb4 | #52666f | Metadata and placeholders |
| `--accent` | #ccff00 | #ccff00 | Filled primary actions |
| `--accent-fg` | #2a3439 | #2a3439 | Text on lime |
| `--accent-ink` | #ccff00 | #526600 | Accent text / links |
| `--focus` | #ccff00 | #526600 | Keyboard focus |
| `--success` | #7bdda3 | #147343 | Success / completed |
| `--warning` | #f5c76a | #825500 | Pending / warning |
| `--danger` | #ff8b80 | #b52d25 | Errors / destructive actions |
| `--info` | #70cefa | #006a99 | Information / active |

`--line` is a quiet separator; `--line-strong` outlines inputs and interactive
controls; `--line-bright` emphasizes hover. `--accent-glow` is a legacy name for
a subtle flat selected tint, not a luminous shadow. Status aliases:
`--status-pending/active/elevated/done/denied`. Status is always also conveyed
with text. Never use white text on lime or lime text on a light surface.

## Shared controls and accessibility

`.sheet` / `.sheet-pad`: flat bordered panels. `.list-item`: calm selectable row.
`.btn` variants: primary, outline, ghost; minimum touch target 44px.
`.field-input`: 48px minimum height, explicit border and visible focus.
`.alert` variants and `.chip` status classes share semantic tokens.
`.bubble-me` uses lime with gunmetal text; incoming bubbles use surface/ink.
QR codes intentionally retain white backgrounds to preserve scanner contrast.
Avatar colors are decorative identity colors and retain independent contrast.

`.portal-header` uses segmented desktop navigation at 1200px+, with a native modal
dialog drawer below that width. Dropdowns are disclosures with native link tab
order; Escape restores trigger focus. The dialog traps focus and makes the
underlying page inert. Route changes close navigation; existing routes and query
parameters are preserved. Verified-only financial shortcuts are replaced by a
KYC status link for unverified clients. Staff retain their existing sidebar.

Dark is the default. The `theme` localStorage key and `data-theme` attribute are
stable. Use semantic variables, not Tailwind `dark:` colors (there is no class-
based dark theme). Motion is short, decorative patterns are static and confined
to public/entry surfaces, and reduced-motion preferences disable transitions.

## Staff conversation panes

The dashboard note, live-chat and ticket details share `.conversation-*` styling
and `components/dashboard/Conversation.tsx`. Incoming messages use `--bg`, outgoing
messages use `--surface-2`, and lime is reserved for primary actions. Private ticket
notes use an explicit lock label and audience hint rather than a lime bubble.
Headers group identity/status; labelled native disclosures hold management fields;
a bottom composer remains visible while the thread scrolls. Enter sends and
Shift+Enter inserts a line break; disabled/pending/error states retain their labels.
This is scoped to the three staff panes; global `.bubble-*` styles stay unchanged.

### Staff reading comfort (2026-10-20)

Staff dashboard utility labels use 13px; shared conversation metadata uses 13px
and message/composer text 15px. Conversation surfaces have dedicated theme tokens:
dark thread `#272e32`, incoming `#1f262a`, outgoing `#333d43`; light thread
`#f5f7f7`, incoming `#fff`, outgoing `#e8eef0`. Counts and decorative heading
accents are neutral; primary actions and selection retain the brand lime.
The dashboard header exposes the existing persisted light/dark toggle.
