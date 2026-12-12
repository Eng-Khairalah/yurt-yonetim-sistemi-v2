# Phase 7 regression matrix

**Date:** 13 December 2026 (Europe/Istanbul)

## Executed

| Area | Scenario | Result | Evidence |
| --- | --- | --- | --- |
| Backend build | Release solution build to isolated `.yys-run/phase7-build`; running app binaries were not overwritten | PASS; 0 warnings, 0 errors | Local build output |
| .NET unit tests | Domain/application test assembly | PASS; 4/4 | `dotnet vstest` |
| SQL integration | Integration tests against separate `YYS_Phase7Test` | PASS; 8/8, 0 skipped | `dotnet vstest` |
| Stored procedures | Execute all 35 installed procedures with valid-path fixtures and rollback | PASS | `database/tests/02_procedure_smoke_tests.sql` |
| Birth-date persistence | Date-only insert/read/update, nullable compatibility, and future-date rejection | PASS | `database/tests/04_phase7_date_of_birth.sql` |
| Frontend unit tests | Vitest | PASS; 19/19 across 6 files | `npm run test -- --run` |
| Frontend lint and build | ESLint, TypeScript, Vite production bundle | PASS | `npm run lint`; `npm run build` |
| Date picker | Direct year/month, April 2003 selection, arrow/Enter, manual input, leap day, invalid day, clear, min/max, and existing-value preservation | PASS | `frontend/src/localized-date-picker.test.tsx`; [calendar screenshot](../screenshots/phase7/after/student-date-picker-2003.png) |
| Student form and Turkish search | Empty form validation; search `Aslı` and `aslı` returns matching demo student; no record submitted | PASS | `frontend/e2e/phase7-ui.spec.ts` |
| Responsive UI | Dashboard, student form, settings, and popup checked at 360/390/768/1024/1440/1920 px; no document overflow; popup remained within viewport | PASS | `frontend/e2e/phase7-ui.spec.ts` |
| Themes and contrast | Light/dark dashboard and calendar; measured shared secondary text and primary controls at or above 4.5:1 | PASS for measured pairs | Phase 7 browser test and screenshots |
| Settings and mobile navigation | User management, leave policy settings, and 360 px mobile drawer | PASS | [users and settings](../screenshots/phase7/after/users-and-settings.png); [mobile navigation](../screenshots/phase7/after/mobile-navigation.png) |
| Stress browser acceptance | Dashboard, students, fees, access logs, reports; 28 concurrent GETs | PASS; 28/28 successful, 0 page errors, 0 5xx | `frontend/e2e/phase6-stress.spec.ts` on `YYS_StressTest` |
| Sequential benchmark | 20 warmed samples x 7 routes | PASS; 140/140 successful | [Phase 7 performance report](PHASE7_PERFORMANCE_REPORT.md) |
| Data preservation | Compare final core table counts with Phase 6 baselines after removing only identified QA sign-in audit entries | PASS; demo and stress counts restored | [UI/UX report](PHASE7_UIUX_REPORT.md); [performance report](PHASE7_PERFORMANCE_REPORT.md) |

## Existing coverage retained

The Phase 6 matrix records administrator, staff, and student access checks, protected historical records, finance, placements, leave/departure flows, localization, and responsive navigation in [TEST_CASE_MATRIX.md](TEST_CASE_MATRIX.md). Those full mutating journeys were not rerun against the demo database during Phase 7. The Phase 7 browser checks used reads and client-side validation only; no student, payment, placement, leave, setting, or user record was submitted.

## Not independently re-executed in Phase 7

- Direct unauthorized API requests and a full role-by-role matrix across every implemented role.
- Concurrent finance and placement writes, duplicate-submit race behavior, and deactivation/history retention workflows.
- A full automated contrast audit across every control, chart, disabled state, and application page. The measured shared palette pairs pass 4.5:1; other page colors were visually reviewed.
- Every operational page at every viewport. The existing Phase 6 workflow evidence remains the regression reference; Phase 7 breakpoints were exercised on dashboard, student registration/table, user settings, calendar, and mobile navigation.

The demo migration added a nullable SQL `DATE` and two reporting indexes and replaced two procedure bundles. The six tracked demo table counts were verified unchanged from the Phase 6 baseline.
