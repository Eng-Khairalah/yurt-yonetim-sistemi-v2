# Phase 7.2 · Numeric inputs and sidebar layout

13 December 2026 · Baseline `89eb456` · Chromium on Windows

## What changed

### Latin digits

Under `ar-SA`, Chromium painted the native number input for **En uzun izin süresi** as **٦٠** even though its DOM value was **60**. Checking the value alone missed the defect. The same native control was used for floor number, bed count, fees and payments.

All five fields now use left-to-right text controls with `lang="tr-TR-u-nu-latn"` and a numeric or decimal keyboard hint. They normalize Arabic-Indic and Eastern Arabic-Indic digits before the form reads the value. The date picker uses the same digit conversion. Phone numbers, identifiers and searches keep leading zeros, punctuation and letters. Names, passwords and free text keep their original input behavior.

| Field | Accepted value | Request value |
| --- | --- | --- |
| Maximum leave days | Integer from 1 to 120 | String |
| Floor number | Integer from 0 to 100 | Number |
| Bed count | Integer from 1 to 12 | Number |
| Fee | 0.01 through 9,999,999,999.99 | Number |
| Payment | 0.01 through the outstanding balance | Number |

Amount fields accept a decimal point, comma or Arabic decimal separator (`٫`). They convert the separator to a point and reject malformed amounts and more than two decimal places. Integer controls reject decimals and scientific notation. Form validity blocks out-of-range submissions.

### Sidebar

The navigation and an empty spacer each claimed half the remaining flex height. The menu scrolled inside its share while the other half stayed empty. Removing the spacer lets the navigation grow to fill available space. The full-height sidebar scrolls as one unit when its contents exceed the viewport. The account link and version stay at the bottom when the menu fits.

| Measurement at 1440 × 1152 | Before | After |
| --- | ---: | ---: |
| Navigation height in pixels | 451 | 901 |
| Navigation scroll height in pixels | 788 | 901 |
| Gap from navigation to account in pixels | 451 | 0 |
| Gap from footer to viewport bottom in pixels | 18 | 18 |

## Screenshots

Playwright captured both production builds on `/admin` in Chromium with `ar-SA`, a 1440 × 1152 viewport, the same clock and the same read-only administrator fixture. The fixture returned the demo's 60-day limit. The field images show the browser's actual rendering.

| En uzun izin süresi before | En uzun izin süresi after |
| --- | --- |
| ![Before, native field displays ٦٠](../screenshots/phase7-2/before/ayarlar.png) | ![After, text field displays 60](../screenshots/phase7-2/after/ayarlar.png) |

| Sidebar before | Sidebar after |
| --- | --- |
| [![Menu cut off above unused space](../screenshots/phase7-2/before/sidebar.png)](../screenshots/phase7-2/before/sidebar.png) | [![Full menu and bottom-aligned footer](../screenshots/phase7-2/after/sidebar.png)](../screenshots/phase7-2/after/sidebar.png) |

## Verification

Commands ran from `frontend/`.

| Check | Result |
| --- | --- |
| `npm test` | 25 passed across 7 files |
| `npm run lint` | Passed |
| `npm run build` | TypeScript and Vite production build passed |
| `npm run e2e -- --workers=3 --output=../.yys-run/phase72-full` | 33 passed, including 16 numeric, 7 sidebar, 8 date/time and 2 login tests |

- **Numeric entry** passed in `ar-SA`, `ar-YE`, `tr-TR` and `en-US`. Tests checked the five numeric inputs, both digit sets, valid and invalid values, mixed identifiers, student and employee phones, receipts, search filters, lookup controls and request types. Unit tests also checked all ten digits in each script and caret position.
- **Navigation** passed at widths of 360, 390, 768, 1024, 1440 and 1920 pixels. At 1152 pixels tall, the administrator menu fit without scrolling. At 520 pixels tall, only the sidebar scrolled and the account link remained reachable. Tests covered the mobile drawer, desktop collapse and expansion, Turkish label clipping, active links and the shorter student menu at 390 × 844.
- **Date and time** tests covered Latin digits, Turkish month and weekday labels, manual entry, keyboard navigation, both themes and ISO submissions.
- **Demo preservation** was checked with read-only queries before the edits and after the browser tests. Both readings of `YYS_Demo_Realistic` showed 450 students, 5,410 fees, 3,238 payments, 10,020 access logs, 480 placements, 21,151 audit logs and a 60-day leave limit. No backend or SQL files changed.

## Changed files

Paths below are relative to `frontend/` unless prefixed with `docs/`.

| Area | Files |
| --- | --- |
| Shared entry and date controls | `src/latin-digits.ts`, `src/numeric-input.tsx`, `src/localized-date-picker.tsx` |
| Reusable search controls | `src/command-palette.tsx`, `src/searchable-bed-select.tsx`, `src/searchable-student-select.tsx` |
| Forms and filters | `src/pages/ManagementPages.tsx`, `src/pages/HousingPage.tsx`, `src/pages/FinancePage.tsx`, `src/pages/StudentsPage.tsx`, `src/pages/AccessPage.tsx`, `src/pages/LeavesPage.tsx` |
| Sidebar | `src/layout.tsx`, `src/styles.css` |
| Regression checks | `src/numeric-input.test.tsx`, `e2e/numeric-entry.spec.ts`, `e2e/sidebar-layout.spec.ts`, `playwright.config.ts` |
| Evidence | `docs/qa/PHASE7_2_HOTFIX_REPORT.md` and the four PNGs linked above under `docs/screenshots/phase7-2/` |

## Limits

Browser coverage used Playwright Chromium and emulated viewport sizes. Other engines and physical mobile keyboards remain untested. The numeric tests intercepted API requests to inspect the outgoing values without saving records in the demo. Database checks compared counts and the setting only.
