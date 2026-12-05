# NgajiConnect design system

## Direction

A readable learning journal and a practical institutional workspace. The interface should feel calm, specific to Qur'an education, and useful during real teaching and administration. The visual direction is Modern Islamic Minimalist with a bright Dodger Blue and pure white palette: white and airy ice-blue surfaces, deep navy-ink typography, brand blue `#1E90FF`, and a single restrained geometric grid motif. Geometric detail belongs at page edges and framing areas, never behind dense records or form fields.

The public site uses editorial composition: a direct introduction, a properly attributed Arabic reading passage, a program index, a guide to the learning workflow, and account help. The application prioritizes upcoming sessions, published notes, meaningful summaries and searchable records.

## Audit and changes

| Previous pattern | Design decision |
| --- | --- |
| Large greeting banner with ornamental circles and book icon | Remove it; show a short role-specific introduction and a schedule/payment action |
| Two rows of repetitive statistic cards | One ruled summary strip; secondary institutional figures are a compact text row |
| Every dashboard section inside a rounded card | Use open sections separated by fine rules; agenda precedes charts in DOM order |
| Bright pale-blue page background and weak text | Neutral paper surfaces, darker ink and readable secondary text |
| Generic floating cards, sparkle icons and arch illustration | Use an editorial reading panel with the existing attributed passage |
| Three identical program cards | Program index with distinct headings and explanatory text |
| Settings and profile enclosed in repeated cards | Section labels and descriptions beside fields on desktop; stacked on mobile |
| Nested cards for each attendance entry | A roster separated by rules, keeping each student's fields together |
| Mobile menu merely translated offscreen | Inert closed drawer, background scroll lock, focus containment, Escape and focus restoration |
| Small labels and low-contrast dates | Regular controls/labels at 14px+, metadata at 12–13px, body text at 16px |

## Tokens

Canonical values are CSS variables in `src/app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#0F2744` | Main text and button label |
| `--cyan` | `#1E90FF` | Primary brand blue; compatibility alias for --brand |
| `--teal` | `#0E63C4` | Accessible darker blue; compatibility alias for --brand-link |
| `--accent-soft` | `#E8F1FF` | Selected/supporting information |
| `--bg` / `--surface` | `#FFFFFF` / `#FFFFFF` | Page and working surface |
| `--nav-bg` | `#FFFFFF` | Sidebar and neutral status |
| `--muted` | `#475B75` | Secondary copy |
| `--line` / `--line-strong` | `#DCE7F7` / `#C1D5F0` | Dividers and section rules |
| `--control-line` | `#687E99` | Input and outlined-button boundaries |
| `--success` / `--warning` / `--danger` | `#216344` / `#845314` / `#a33434` | Real states with explicit text |
| `--radius` / `--radius-lg` | 6px / 8px | Controls and dialogs/data surfaces |
| `--shadow-dialog` | One restrained elevation shadow | Modal only |
| `--ease` | 150ms ease | Hover and drawer feedback |
| `--type-body` / `--type-label` / `--type-meta` | 1rem / .875rem / .8125rem | Body, regular UI labels and secondary metadata |

Spacing follows the 4px scale: 4, 8, 12, 16, 24, 32, 48px. Use 20px only as an intermediate control/row inset, and 64–72px for public sections. No arbitrary per-page values without a layout reason.

Typography: the existing locally packaged Plus Jakarta Sans handles the product. Georgia adds a restrained editorial voice to the public headline and quotation; Noto Naskh Arabic renders the Arabic passage. No additional remote fonts. Body 16px / 1.65, form labels and supporting UI 14px, metadata 12–13px, application titles 23–26px. Public headings scale to 56px on wide screens, with deliberate line lengths. Use tabular numbers for money, dates and summary figures.

## Composition and components

- Dashboard: short introduction, period selector, compact summary, agenda, chart, published notes and action list. Role-specific data remains supplied by the existing service. Never display invented growth percentages or placeholder activity as real data.
- Records: title and primary action first; quieter report downloads; search and status controls; grouped date/entity filters; table; pagination. At 1199px and below, record lists keep every field and row action visible when the workspace is narrowed by a sidebar. Larger tables scroll locally instead of stretching the page. Schedules use an agenda list on phones.
- Settings: descriptions in a narrow left column and fields in the wider right column. Group identity, contact and billing preferences. Keep existing save behavior and field names.
- Attendance: one named roster entry per student, with aligned status and notes fields. Show loading, empty and error feedback.
- Buttons: brand blue with dark ink text for primary actions. Use outlined secondary actions and quiet text controls for exports. Avoid hover movement. On phones, frequently used targets are at least 44px high.
- Forms: visible labels, 44px controls, clear required/error feedback. Keep full-width fields where the content demands it. Do not replace browser semantics with decorative controls.
- Dialogs: modest radius, clear title and description, visible 44px close control; Radix supplies modal focus behavior. Constrain width and height and allow internal scrolling.
- Status: compact rectangular labels, semantic text and color. Do not style unrelated category metadata as successful completion.
- Charts: dark blue stroke, flat restrained fill, readable axis labels, real data only. Animation is disabled for data charts.
- Empty states explain what is absent and where records come from. Avoid ornamental illustrations or motivational filler.
- Public offline fallback and PDFs share the refined palette. The service worker caches only the existing public allowlist; private content remains network-only.

## Responsive and accessible behavior

- 1024px and above: persistent 244px sidebar. Main content is bounded at 1440px.
- Below 1024px: modal navigation drawer and four-item bottom navigation with safe-area padding.
- Below 768px: dashboard sections and account entry stack; statistics use two columns; settings labels move above their fields.
- Below 600px: single-column forms, spacious touch controls, single-column record details at the narrowest widths, schedule entries instead of a desktop schedule table.
- Weekly schedule becomes a day-by-day agenda below 1200px to preserve readable event details.
- Maintain visible focus, logical DOM order, `aria-current`, labelled controls, semantic statuses, and reduced-motion support. Prevent document overflow through layout constraints, not global `overflow-x: hidden`.

## Quality assurance

Use `tests/e2e/visual.spec.ts` through the isolated test harness with `VISUAL_QA=1`. It covers all registered admin modules, public/account pages, profile/settings, student detail, role dashboards and representative dialogs at nine viewport widths. It checks page overflow and browser errors, plus mobile drawer focus and error/loading/empty states. The functional suite continues to cover authorization, exports, authentication, CRUD, journals, schedules and imports.

PowerShell example (process environment only):

```powershell
$env:NEXT_PUBLIC_APP_URL = 'http://localhost:3100'
npm run build
$env:VISUAL_QA = '1'
npm run test:e2e
```

Screenshots are test artifacts under `.local/visual/`, not production data. Review representative screenshots at every width and additional long forms/tables. A passing build alone is not visual approval. Record completed checks and remaining limitations in `docs/REDESIGN-QA.md`.

## Phase 2 refinement

- Separate finance and program/class navigation by task, without changing permissions.
- Weekly agenda uses aligned date and navigation controls, a single-column event list on phones, neutral past-event surfaces and explicit current-day text.
- Unchanged week selection must not trigger loading. Failed requests clear stale entries and offer retry.
- Keep explicit accessible profile labels, current-page indicators, 44px mobile navigation targets and safe-area spacing.
- Recheck all nine viewport sizes before visual approval.

## Brand refresh — blue and white

Canonical colors: `--brand: #1E90FF`, `--brand-hover: #47A6FF`, `--surface: #FFFFFF`, `--brand-link: #0E63C4`, `--ink: #0F2744`, `--ink-deep: #0B2240`, `--paper: #F4F8FF`, `--accent-soft: #E8F1FF`. Primary actions use brand blue `#1E90FF` with deep navy-ink text. The sidebar and data surfaces remain white; the workspace canvas uses airy ice blue. Semantic statuses retain their distinct colors. The repeated vector in `public/islamic-grid.svg` is the only geometric motif and appears at low contrast in limited framing areas. Keep existing layouts, forms and workflows.

## Task-first workflows

- Keep login/profile creation together by default for student, teacher and guardian registration. Preserve the existing-account option. Registration with selected relationships is atomic and server-authorized.
- Present next-step actions on the student profile and role-specific dashboard; preselect relevant records from contextual links. Advanced relationship and system menus remain accessible in collapsible navigation groups.
- Use checkboxes and searchable participants for recurring lessons. Journals list participants of the selected lesson, group optional notes, and default new records to draft.
- Offer payment confirmation from the invoice and report creation from published evaluation. Keep amounts editable and retain existing verification and publishing rules. Use brand blue #1E90FF and white #FFFFFF surfaces.

## Row actions

Every data table displays a consistent eye, pencil, and trash control with accessible names Lihat detail, Edit data, and Hapus data. Record-list layouts also show visible Lihat, Edit, and Hapus labels on touch-sized controls. Keep protected actions visible but disabled when the role or record state prohibits them. Confirm all removals. Archive identities/master data, cancel lessons and unpaid invoices, reject pending payments as finance, reset attendance, and only physically delete eligible relationships, holidays, incomplete tasks or draft learning records. Preserve published reports, verified payments and immutable logs. Keep role and ownership validation on the server; the icons are not authorization.

## Mobile experience

At widths below 1200px render the shared module data as a readable record list, not a compressed table. Include every displayed column, record status and the same authorized row actions as desktop. Keep action touch targets at least 44×44 CSS px. Use single-column form fields, 16px input text, wrapping controls, safe-area padding and compact calendars on phones. At 320–359px use single-column record details and statistics. Do not hide page overflow to conceal broken layouts. Visual QA covers 320, 360, 375, 390, 414 and 430px phone widths, 768px tablet and 1024/1440px desktop, all accessible role modules on phones, and common dialogs. Real-device Safari/Android testing remains a separate release check.
