# Frontend Reengineering Report

## Application structure

The frontend remains a React 19 and strict TypeScript single-page application built with Vite. The reworked source separates route/page responsibilities, shared accessible controls, API transport, date/format utilities, authentication/layout state, and test fixtures.

- `frontend/src/App.tsx` and `layout.tsx` compose routes, navigation, authentication context, workspace and responsive navigation.
- `frontend/src/api.ts` owns the same-origin/API client behavior, cookie credentials, antiforgery token handling, typed request/response shapes, and error mapping.
- `frontend/src/components.tsx` supplies shared fields, buttons, tables, cards, loading/error/empty feedback and page controls.
- `frontend/src/searchable-student-select.tsx` and `searchable-bed-select.tsx` provide keyboard-operable entity search over paged server results.
- `frontend/src/localized-date-picker.tsx`, `date-utils.ts`, and `format.ts` centralize Turkish date and number display.
- `frontend/src/pages/` groups dashboard, students, housing, finance, leaves, access, and administration workflows.
- `frontend/src/confirmation-provider.tsx` and `toast-context.ts` keep destructive action decisions and feedback within the app.
- `frontend/src/command-palette.tsx` provides `Ctrl+K`/click navigation and authorized server-side student search.

## Design system and behavior

The custom component styling uses the project CSS/Tailwind setup rather than a generic dashboard template or shadcn/ui. Shared spacing, surfaces, semantic status colors, field labels, focus treatment, tables, buttons, dialogs, feedback messages, and light/dark tokens are defined in `frontend/src/styles.css` and reusable components. Theme preference persists locally.

Navigation responds to viewport size: role-filtered links are grouped into collapsible sections, the desktop sidebar can switch to icon-only mode, and mobile uses a drawer. Route breadcrumbs retain student-to-profile context. The command palette responds to `Ctrl+K`, arrows, Enter, Escape, and focus trapping; it filters permitted pages and queries student records through the existing paged endpoint for staff roles. Data-heavy pages keep search, filters, page size, count, and paged rows together. Long student/bed choices search remotely and announce selection state; available bed options show visual bed symbols and room coordinates. Smaller domain code lists stay ordinary selects. Dedicated detail and edit routes keep long forms focused; concise operational actions remain beside the row or entity that they affect.

## Data and cache flow

The frontend queries the ASP.NET Core API using TanStack Query. Keys include entity and search/page/filter state. Successful mutations invalidate the related query families so refreshed pages do not rely on stale local copies. The Housing page's available-bed query-key mismatch was fixed during Phase 5. The dashboard has no fabricated client-side filler: series are built from the API's monthly financial query, which reads actual payment and reversal data.

## Accessibility and localization

Controls use visible labels, button names, focus outlines, explicit accessible names for row controls and search selectors, unique listbox IDs, and keyboard-operable selection. Turkish localization includes day/month labels, Latin digits, `DD.MM.YYYY`, 24-hour times, currency and audit entity labels. The 2-university/8-department Demo lookup data remains a small native-selector catalog. The page was checked at 360/390/768/1024/1440/1920 widths; no horizontal page overflow was found. The existing keyboard check is a sign-in/focus smoke, not a complete accessibility audit.

## Verification evidence

- ESLint: passed.
- Vitest/React Testing Library: 15 passed across 6 files.
- TypeScript and Vite production build: passed.
- SQL-backed Playwright UAT: 1 full test passed, covering 27 business interactions.
- Login/keyboard-focus browser tests: 2 passed.
- Targeted Demo browser smoke: SQL counts matched dashboard values, theme toggle passed, no horizontal overflow at six widths, and no failed local requests after initial auth handling.

Screenshots are in [`docs/screenshots/demo`](../screenshots/demo/). No external production deployment was performed.
