# Browser User Acceptance Results — Phase 3

**Run:** Playwright Chromium, real frontend + ASP.NET API + isolated local SQL Server database; `tr-TR`, `Europe/Istanbul`. **Result:** `1 passed (47.5s)` for the comprehensive Phase 3 user journey. Test source: [`phase3-uat.spec.ts`](../../frontend/e2e/phase3-uat.spec.ts); config: [`playwright.acceptance.config.ts`](../../frontend/playwright.acceptance.config.ts). The UAT created fictional uniquely named records and kept them in the isolated Phase 3 database to preserve the evidence.

| # | Acceptance flow | Actual assertion/evidence | Result |
|---:|---|---|---|
| 1 | Administrator login | Authenticated into the live SQL-backed application | PASS |
| 2 | Student registration | New student row and detail view appeared | PASS |
| 3 | Student information editing | Changed profile was shown after save/reload | PASS |
| 4 | Student account management | Portal account linked to the student profile and login journey | PASS |
| 5 | Student status management | Status changed and displayed in profile/list | PASS |
| 6 | Building management | Dormitory and building created in the housing hierarchy | PASS |
| 7 | Floor management | New floor persisted under selected building | PASS |
| 8 | Room management | New room persisted under selected floor | PASS |
| 9 | Bed management | Beds created and availability/state shown | PASS |
| 10 | Student placement | Student and bed linked; dashboard occupancy changed | PASS |
| 11 | Occupied bed rejection | Already occupied bed was unavailable for another assignment | PASS |
| 12 | Room transfer | New assignment/history saved; old placement closed | PASS |
| 13 | Fee creation | Student fee appeared in balance view | PASS |
| 14 | Partial payment | Remaining balance recalculated and displayed | PASS |
| 15 | Full payment | Balance reached zero and settled state displayed | PASS |
| 16 | Payment reversal | Reversal entry appeared while original ledger history remained | PASS |
| 17 | Leave request creation | Two requests submitted and shown in student portal | PASS |
| 18 | Leave approval and rejection | Staff decisions persisted with the corresponding statuses | PASS |
| 19 | Student exit registration | Exit movement appeared in history | PASS |
| 20 | Student entry registration | Entry movement appeared in history | PASS |
| 21 | Employee management | Employee created and employment status updated | PASS |
| 22 | Student departure | Departure saved, housing released, status/history/dashboard updated | PASS |
| 23 | CSV export | Downloaded finance CSV was non-empty and had expected content | PASS |
| 24 | Print-to-PDF report | Browser produced a 3-page A4 PDF; rendered page images visually inspected | PASS |
| 25 | Audit history | UAT actions appeared in audit view | PASS |
| 26 | Role restrictions | Staff administrator-only denial; student cross-record/admin denial; own student data allowed | PASS |
| 27 | Light/dark theme persistence | Theme switched and persisted after navigation/reload | PASS |

## Responsive and keyboard checks

The browser checked document width at **360, 390, 768, 1024, 1440, and 1920 px**; all six checks passed with no horizontal page overflow. The final mobile drawer and dark dashboard were captured after animations/data loading completed.

The login browser smoke was expanded to verify keyboard-only focus order (username → password → submit) and a visible 2 px focus outline on inputs and the submit button. The focused Playwright run passed **2/2 tests**. This verifies the sign-in keyboard path; it is not a full keyboard or screen-reader audit of every operational page.

## Screenshot and export evidence

Evidence directory: [`docs/screenshots/phase3/`](../screenshots/phase3/).

- [Administrator dashboard](../screenshots/phase3/dashboard-admin.png)
- [Edited student profile](../screenshots/phase3/student-profile-edited.png)
- [Housing after transfer](../screenshots/phase3/housing-after-transfer.png)
- [Finance after settlement and reversal](../screenshots/phase3/finance-after-settlement-and-reversal.png)
- [Student leave requests](../screenshots/phase3/student-leave-requests.png)
- [Leave review results](../screenshots/phase3/leave-review-results.png)
- [Financial report](../screenshots/phase3/reports-after-uat.png)
- [Audit history](../screenshots/phase3/audit-after-uat.png)
- [Departure history](../screenshots/phase3/departure-history-after-uat.png)
- [Dashboard after departure](../screenshots/phase3/dashboard-after-departure.png)
- [Dark dashboard](../screenshots/phase3/dashboard-dark-after-uat.png)
- [Mobile navigation](../screenshots/phase3/mobile-navigation-after-uat.png)
- [CSV export](../screenshots/phase3/phase3-financial-report.csv)
- [Print PDF](../screenshots/phase3/phase3-financial-report-print.pdf) and rendered pages [1](../screenshots/phase3/phase3-financial-report-print-page-1.png), [2](../screenshots/phase3/phase3-financial-report-print-page-2.png), [3](../screenshots/phase3/phase3-financial-report-print-page-3.png)

The print PDF is 108,927 bytes, unencrypted, A4, and 3 pages. The CSV is 130 bytes. Generated screenshots, CSV, PDF and UAT records are fictional test evidence.
