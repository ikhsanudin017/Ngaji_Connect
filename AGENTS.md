# NgajiConnect project instructions

## Preserve the working product

- Work in the existing Next.js, TypeScript and PostgreSQL architecture. Do not rebuild the app or change frameworks for visual work.
- Preserve authentication, CSRF protections, role permissions, scoped queries, API contracts, financial calculations and published report snapshots.
- Never seed demonstration records into Neon production. Use the isolated PostgreSQL harness for tests and screenshots.
- Keep credentials in ignored environment/local files. Never include `.env`, `.local`, `.vercel`, session cookies or account passwords in commits or screenshots intended for publication.
- Respect user changes already present in the checkout.

## Visual design

- Read `DESIGN.md` before frontend work. The canonical tokens and responsive rules live in `src/app/globals.css`.
- Preserve brand blue #1E90FF and pure white #FFFFFF surfaces across the website. Use dark ink labels on primary blue actions and darker blue (#0E63C4) for accessible links, focus and charts. Preserve semantic status colors.
- Design around the task: agenda and learning notes for dashboards, searchable records for modules, grouped sections for settings, readable editorial sections for the public site.
- Do not reintroduce greeting banners, decorative stars, blobs, gradients, floating mock cards, excessive shadows, repeated card grids or gratuitous icon tiles.
- Use separators, lists, tables and headings before adding a card. Status colors must communicate real state and include text.
- Use Indonesian copy with concrete instructions. Do not invent testimonials, statistics, students or provider capabilities.
- Preserve semantic headings, keyboard access, visible focus, dialog focus containment and reduced-motion support. Hidden mobile navigation must not receive focus.
- Test mobile as a distinct layout. Keep touch targets comfortable, inputs readable and wide data tables scrollable inside their container.

## Verification

- Run lint, type checking, unit tests and a production build after substantial UI changes.
- Run `npm run test:e2e` for affected workflows; it runs integration checks in isolated PostgreSQL before browser tests.
- Next inlines `NEXT_PUBLIC_APP_URL` at build time. For local E2E, build with that process variable set to `http://localhost:3100`; do not edit production environment files to do this.
- For a full visual audit, set `VISUAL_QA=1` when running `npm run test:e2e`. The opt-in suite captures all modules at 1920, 1440, 1024, 768, 390 and 360px under ignored `.local/visual/`.
- Inspect screenshots, not only test exit codes. Recheck changed layouts after fixing an observed issue.
- Keep production deployment on the existing Vercel project. Do not change hosting, schema or environment configuration for a visual redesign.

## Phase 2 regression safeguards

- Preserve task-based navigation groups and existing role filtering.
- Date controls must handle unchanged values without indefinite loading; failed requests must clear stale results and offer retry.
- Preserve accessible profile labels, mobile drawer focus, touch targets and safe-area spacing.
- Run the weekly agenda regression and opt-in visual audit for calendar or navigation changes.

## Task-first UX

Prefer one coherent task per form, explicit next-step links, and context preselection. Preserve the original account/profile APIs for existing accounts, but use atomic admin-only registration for new profiles. Never bypass server validation, relationship scope, financial verification, or publication controls. Test registration rollback and restricted roles.
