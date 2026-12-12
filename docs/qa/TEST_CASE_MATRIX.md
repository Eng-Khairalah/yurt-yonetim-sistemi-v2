# Phase 6 test case matrix

| ID | Area | Scenario | Result | Evidence |
| --- | --- | --- | --- | --- |
| DB-01 | Database | Initialize isolated `YYS_QA`, `YYS_Demo_Realistic`, and `YYS_StressTest` schemas | PASS | Setup verification output |
| DB-02 | Database | Check all constraints on each Phase 6 database | PASS; no violations | `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` |
| DB-03 | Data | Verify realistic dataset totals, status distributions, active placements, payment balances, contact domains, and event alternation | PASS | [Realistic dataset report](REALISTIC_DATASET_REPORT.md) |
| DB-04 | Data | Verify high-volume dataset totals and repeat-safe seed behavior | PASS | [Stress dataset report](STRESS_DATASET_REPORT.md) |
| API-01 | .NET | Run domain/application unit tests | PASS; 4/4 | `scripts/test.ps1` |
| API-02 | SQL integration | Run SQL-backed integration suite on `YYS_QA` | PASS; 8/8, 0 skipped | `scripts/test.ps1` |
| WEB-01 | Frontend | Run Vitest suite | PASS; 15/15 across 6 files | `scripts/test.ps1` |
| WEB-02 | Frontend | Run ESLint and TypeScript/Vite production build | PASS | `scripts/test.ps1` |
| WEB-03 | Login and keyboard | Turkish login screen, form labels, Tab navigation, visible focus | PASS; 2/2 | `frontend/e2e/login.spec.ts` |
| WEB-04 | Student records | Create a student, edit profile, create portal account, change status | PASS | [Edited student screenshot](../screenshots/phase6/student-profile-edited.png) |
| WEB-05 | Housing | Create infrastructure and rooms, change maintenance states, place students, reject occupied-bed choice, transfer a student | PASS | [Housing screenshot](../screenshots/phase6/housing-after-transfer.png) |
| WEB-06 | Finance | Create fee, record partial and full payments, reverse a payment, settle the remaining balance | PASS | [Finance screenshot](../screenshots/phase6/finance-after-settlement-and-reversal.png) |
| WEB-07 | Roles | Create DormitoryStaff user; verify staff cannot access administration; verify student cannot access another profile or administration | PASS | Browser acceptance trace |
| WEB-08 | Employees | Create employee and change employment status | PASS | Browser acceptance trace |
| WEB-09 | Leave and departure | Submit leave requests, approve/reject them, block departure during approved leave, then process a valid departure | PASS | [Leave review screenshot](../screenshots/phase6/leave-review-results.png), [departure history](../screenshots/phase6/departure-history-after-uat.png) |
| WEB-10 | Access | Record entry and exit events and view them in reports | PASS | Browser acceptance trace |
| WEB-11 | Reports and audit | Open reports, download CSV, print to PDF, inspect audit history | PASS | [Reports screenshot](../screenshots/phase6/reports-after-uat.png), [print PDF](../screenshots/phase6/phase6-financial-report-print.pdf) |
| WEB-12 | Localization and theme | Verify Turkish UI with `tr-TR` and `Europe/Istanbul`; persist dark theme through reload | PASS | [Dark dashboard screenshot](../screenshots/phase6/dashboard-dark-after-uat.png) |
| WEB-13 | Responsive | Check no document overflow at six widths; open mobile navigation at 360 px | PASS | [Mobile navigation screenshot](../screenshots/phase6/mobile-navigation-after-uat.png) |
| ST-01 | High-volume UI | Load dashboard, students, fees, access logs, and reports from `YYS_StressTest` | PASS; 0 page errors, 0 5xx responses | `frontend/e2e/phase6-stress.spec.ts` |
| ST-02 | Concurrent reads | Send 28 concurrent GETs across seven high-volume API routes | PASS; 0 failed responses | [Performance report](PERFORMANCE_REPORT.md) |
| PERF-01 | Sequential API latency | Twenty warmed samples for seven routes | PASS; 140/140 successful | [Performance report](PERFORMANCE_REPORT.md) |

The product exposes no `DELETE` route for these operational records. The journey covered create, read, update, status change, historical closeout, payment reversal, and ledger-preservation paths.
