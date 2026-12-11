# Phase 5 UI/UX Refinement

This report records refinements made after the Phase 3 acceptance run. It does not replace the SQL-backed application or its authorization model. Screenshots are from the separate fictional Demo database.

## Before and after

| Current light theme | Current dark theme |
|---|---|---|
| ![Phase 5 dashboard light](../screenshots/demo/dashboard-light.png) | ![Phase 5 dashboard dark](../screenshots/demo/dashboard-dark.png) |

![Phase 5 dashboard at 390 pixels](../screenshots/demo/dashboard-mobile-390.png)

The Phase 5 dashboard shows a rolling six-month SQL-backed trend with Turkish currency labels. The light, dark, and mobile captures use the separate seeded Demo database. An earlier Phase 2 UAT comparison capture is retained in the local submission bundle but excluded from public source control because it contains test-user details.

## Changes delivered

### Localization and interaction

- App-controlled Turkish date and date-time entry uses Latin digits, Turkish calendar labels, `DD.MM.YYYY`, and 24-hour time.
- In-app confirmation and feedback patterns replace browser-native confirmation text for sensitive flows.
- Audit presentation translates known entity and event identifiers while preserving raw SQL audit history.
- Accessible searchable student/bed controls expose explicit names and unique listbox identifiers.
- Grouped navigation can collapse by section; desktop supports persistent icon-only mode and mobile keeps the drawer. Route breadcrumbs retain student detail context.
- `Ctrl+K` or the visible search trigger opens a keyboard-operable command palette. It filters permitted pages and searches student records through the paged API for staff roles.

### Scalable data surfaces

- Large data collections use API-side search and pagination rather than rendering every row.
- Query keys are consistent across pagination/search and are invalidated after writes; the housing bed-search invalidation defect was corrected.
- Student and available-bed selection use the same server-side search/page contract as housing inventory.
- Available-bed result rows present a visual bed icon, room hierarchy, bed label and availability state while retaining the full accessible option text.
- Small catalog lists (room types, universities/departments, dormitory structure) remain simple native controls while their seeded counts are small. This boundary is called out in the UAT findings.

### Dashboard and charts

- Monthly financial data comes from SQL queries over recorded payments and reversals; the displayed range is rolling six months.
- The query is chronological and the currency axis renders localized Turkish-lira values in thousands.
- The prior available-bed filter precedence defect is covered by a no-match SQL regression case.

### Responsive behavior and evidence

The reviewed layout was checked at widths 360, 390, 768, 1024, 1440, and 1920 pixels. The page did not develop horizontal overflow. Screenshot files are [`dashboard-light.png`](../screenshots/demo/dashboard-light.png), [`dashboard-dark.png`](../screenshots/demo/dashboard-dark.png), and [`dashboard-mobile-390.png`](../screenshots/demo/dashboard-mobile-390.png). These captures are checked-in image evidence, not substitutes for manual acceptance of each screen.

## Validation results

The final local frontend checks passed: ESLint, 15 Vitest cases across 6 files, and TypeScript/Vite production build. Layout regressions cover `Ctrl+K` page navigation and collapsed navigation persistence. The SQL-backed Playwright journey passed with 27 business interactions. Separate login and keyboard-focus tests passed 2/2. Demo smoke checks confirmed SQL-backed student/resident counts, page and student-number command search, profile breadcrumbs, navigation groups, icon-only collapse, theme switching, the six viewport widths, and no failed local requests. One transient page error did not recur in a focused replay; the unconfirmed observation is recorded in [`HUMAN_UAT_FINDINGS.md`](HUMAN_UAT_FINDINGS.md). A full screen-reader review and all-page keyboard audit remain future work.
