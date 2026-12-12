# YYS — Final Integrated Acceptance Report

**Current update:** 2026-12-12, Phase 5 local verification and publication review  
**Workspace:** `E:\AAAA`  
**Overall:** **PASS WITH DOCUMENTED LIMITATIONS** for the locally tested application and academic submission. Core SQL-backed workflows, the specified academic query set, the complete trigger event matrix, automated tests, all 27 browser UAT interactions, and a schema-level 3NF analysis are recorded. Exhaustive negative-input cases for every stored procedure, external formal normalization review, full assistive-technology audit, and production-load testing remain outside the completed evidence. Publication and hosted CI are described as of the current run below; no production deployment is performed.

> This report's original Sections 1–9 preserve the Phase 3 evidence as it was recorded on 2026-12-11. The Phase 5 addendum below is authoritative for the current frontend fixes, Demo database, local test counts, documentation, GitHub publication, and hosted CI state. It supersedes earlier statements about Phase 5 work not having run.

## Current Phase 5 acceptance snapshot

| Area | Actual current evidence | Result |
|---|---|---|
| Human UAT findings | 10 findings tracked; localization, high-cardinality selectors, paging, chart, student edit state, administrative confirmation, Demo isolation, and audit label fixes recorded in [`HUMAN_UAT_FINDINGS.md`](docs/acceptance/HUMAN_UAT_FINDINGS.md) | PASS for implemented scope; small catalog selectors and full accessibility audit documented as limits |
| Confirmed backend/data bug | Available-bed optional dormitory predicate corrected; impossible-search SQL integration regression added; housing cache invalidation corrected | PASS |
| Local backend tests | Release build; 4 unit tests and 8 SQL integration tests passed against isolated `YYS_Test` | PASS |
| Frontend checks | ESLint passed; 15 Vitest tests across 6 files; TypeScript and Vite production build passed | PASS |
| Browser verification | SQL-backed Playwright journey passed (27 business interactions); login/keyboard 2/2 passed; Demo smoke verified SQL-backed statistics, theme changes, six responsive widths, and no failed local requests after authentication startup | PASS |
| Academic 3NF analysis | Key and alternate-key catalogue for all 25 tables, filtered-index semantics, dependencies and decomposition documented in the report | PASS — schema-level analysis, not external review |
| Local demo | Separate YYS_Demo; 60 students, 60 placements, 50 active residents, 50 payments, 8 leave requests, and one demo administrator; Phase 2/3 databases preserved | PASS — app remains running at http://localhost:5173 with API at http://localhost:5055 and Swagger at http://localhost:5055/swagger for manual review |
| GitHub publication and hosted CI | Public repository on main; run 48994108092 succeeded for commit 01cf5cfa4faaee4d17684765bf64eff5580a5d65 | PASS — exact run, fixes, and scope in [GITHUB_PUBLICATION_REPORT.md](GITHUB_PUBLICATION_REPORT.md) |

No SQL schema migration was made during Phase 5. Phase 2/3 databases and their historical UAT records were preserved; automated SQL regression used the separate `YYS_Test` clone. No production deployment was performed.

`PASS` is limited to the evidence stated below. It is not a security certification or production-readiness claim. Detailed academic, trigger, procedure and browser matrices are linked in the relevant sections.

## 1. Acceptance summary

| Area | Actual result | Status |
|---|---|---|
| Academic specification | Original three-page university PDF reviewed; every listed criterion mapped to implementation and evidence | PASS; stored-procedure edge matrix remains PARTIAL |
| SQL Server schema and integrity | 25 tables, 25 PKs, 36/36 trusted FKs, 18 CHECKs, 20 UNIQUE constraints, 31 DEFAULTs, 129 NOT NULL columns; DBCC reported no violations | PASS |
| Academic SQL queries | 18 explained query batches executed successfully | PASS |
| Trigger behavior | All 16 audit I/U/D triggers exercised with multi-row deltas; payment ledger and historical-bed protections verified | PASS |
| Stored procedures | All 35 distinct names invoked; critical business paths and selected failures asserted | PARTIAL — per-procedure missing/duplicate/boundary matrices are incomplete |
| Transactions | Placement, transfer, payment and departure success/failure/rollback scenarios passed | PASS |
| Concurrency | Four independent-connection scenarios passed in three repeated runs | PASS |
| .NET backend | Release build; 4 unit tests and 7 SQL integration tests passed; 18 authenticated GET routes returned 200 | PASS |
| Frontend | ESLint, 6 Vitest tests and production build passed | PASS |
| Browser UAT | Comprehensive SQL-backed Playwright journey: 27/27 flows passed; login/keyboard smoke: 2/2 passed | PASS |
| Responsive screens | 360, 390, 768, 1024, 1440 and 1920 px checks all passed without page overflow | PASS |
| Local dependency advisory scans | npm audit reported zero vulnerabilities; NuGet vulnerable-package check reported none | PASS — local scan result |
| Dynamic penetration/XSS testing | No full penetration suite or malicious XSS payload suite was run | NOT TESTED |
| Hosted CI and deployment | No hosted workflow, remote repository operation or production deployment was run | NOT TESTED; external release was explicitly excluded |

## 2. Environment and preserved database state

Verification ran on Windows PowerShell with .NET SDK 10.0.402, Node.js 26.15.0/npm 11.21.3, `sqlcmd` 1.10.0, and SQL Server Express 2025 (17.0.1165.4), local instance `localhost\SQLEXPRESS` using Windows integrated authentication.

The existing `YYS_Phase2_Verification_20261211_02` database was preserved. Phase 3 tests used the separate `YYS_Phase3_UAT_20261211` database, which remains ONLINE. No existing database was reset, dropped or cleared. SQL fixtures wrapped in test transactions were rolled back; fictional browser UAT records and the intentional concurrency payment fixture remain in the isolated Phase 3 database so the executed evidence and ledger history are retained. The database is therefore not a clean-seed snapshot.

Final retained row counts queried from SQL Server:

| Table | Rows | Table | Rows | Table | Rows |
|---|---:|---|---:|---|---:|
| AccessLogs | 28 | AuditLogs | 1,129 | Beds | 184 |
| Buildings | 23 | Departments | 8 | Departures | 7 |
| Dormitories | 21 | EmployeeAssignments | 19 | Employees | 19 |
| FeeTypes | 3 | Floors | 27 | LeaveRequests | 16 |
| Payments | 84 | Placements | 97 | Positions | 4 |
| Roles | 6 | Rooms | 88 | RoomTransfers | 15 |
| RoomTypes | 2 | StudentFees | 80 | Students | 104 |
| SystemSettings | 6 | Universities | 2 | UserRoles | 27 |
| Users | 27 |  |  |  |  |

The live catalog reported 25 tables, 25 primary keys, 36 foreign keys (all enabled/trusted), 18 CHECK constraints, 20 UNIQUE constraints, 31 DEFAULT constraints, 129 non-nullable columns, 35 `yys` procedures, 18 triggers, and 5 views. Five additional standalone unique indexes exist beyond primary-key and UNIQUE-constraint indexes. `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` completed without violations.

## 3. Academic compliance

The authoritative [`2026_2027_VTYS_Proje.pdf`](2026_2027_VTYS_Proje.pdf) was present and all three pages were visually reviewed. Its scope, database, query, procedure, trigger, transaction, testing and submission requirements are mapped with original Turkish wording in [`docs/acceptance/academic-traceability.md`](docs/acceptance/academic-traceability.md).

The project includes an editable ER diagram; SQL Server schema and fictional seed scripts; 18 documented academic queries; parameterized procedures across multiple tables; I/U/D audit and business-rule triggers; explicit transaction examples; test scenarios; and a functional Turkish user interface. The 3NF requirement passed design/schema review, but no formal functional-dependency proof was produced. All required submission categories are included in the synchronized [`submission/`](submission/) bundle along with the original PDF and Phase 3 evidence.

## 4. SQL and database verification

| Check | Actual result | Status |
|---|---|---|
| Academic queries | All 18 batches in `database/queries/07_academic_queries.sql` executed with `sqlcmd -b`; joins, grouping, HAVING, subqueries, required aggregates, conditional/order and multi-table examples were present | PASS |
| Procedure invocation | All 35 distinct installed procedure names were invoked by `02_procedure_smoke_tests.sql` | PASS — invocation/smoke scope |
| Procedure behavior | Browser/SQL state assertions cover registration, placement, transfer, fee/payment/reversal, leave, movement and departure. Selected invalid status, date, amount, duplicate-admin, overpayment and unpaid-departure cases were rejected with expected state preservation | PARTIAL — full case matrix for every procedure is not complete; see [`procedure-verification-matrix.md`](docs/acceptance/procedure-verification-matrix.md) |
| Trigger matrix | Actual catalog has 18 triggers. Sixteen audit triggers each handle INSERT/UPDATE/DELETE; every one passed multi-row audit-delta checks. Payment INSERT audit and UPDATE/DELETE denial (SQL 51011), and historical bed DELETE denial (SQL 51010) preserved rows/history | PASS — see [`trigger-verification-matrix.md`](docs/acceptance/trigger-verification-matrix.md) and `database/tests/03_trigger_acceptance_matrix.sql` |
| Transaction scenarios | Successful and failing placement, transfer, payment and departure states asserted; failed operations preserved prior state and successful demonstration fixtures were rolled back | PASS |
| Referential/column constraints | 36/36 trusted FKs; CHECK/UNIQUE/DEFAULT/NOT NULL metadata counts and DBCC check recorded above; invalid FK/CHECK/payment/status cases were rejected | PASS — representative invalid values, not one case per column |
| Concurrency | Same bed, same student/two beds, shared fee balance and concurrent transfer were exercised through independent SQL connections; three repeated runs passed | PASS |

## 5. Backend checks

- API Release build completed with **0 warnings and 0 errors** during the clean startup verification.
- .NET unit tests: **4 passed, 0 failed, 0 skipped**.
- SQL integration tests: **7 passed, 0 failed, 0 skipped**.
- The SQL-backed API returned **200** for all **18 authenticated GET routes** checked.
- `/health/ready` executed an actual SQL `SELECT 1`; it reported ready before the frontend UAT.
- Authorization checks verified own-student data access, denial of cross-student and student-admin access, and rejection of an inactive linked student even with an additional role.

The API readiness endpoint and startup script now distinguish process liveness from database readiness. The initial combined test attempt exposed test-runner selection/port reuse issues; the default Playwright config was scoped to the login smoke test, tracked app processes were stopped with the project stop script, and the dedicated full UAT config was used for the SQL-backed journey. Component suites were rerun after the relevant changes; the monolithic `scripts/test.ps1` was not rerun as one command after that correction.

## 6. Frontend checks

- ESLint completed successfully.
- Vitest/React Testing Library: **4 files, 6 tests passed**.
- Production `tsc -b && vite build` completed successfully.
- Login/keyboard Playwright: **2/2 passed**, including username → password → submit focus order and visible 2 px focus outlines.
- The login test results were written to the new ignored `frontend/phase3-keyboard-results/` directory because the existing default `frontend/test-results/` directory is preserved and read-only in this environment.

## 7. Browser UAT and UI/UX

The comprehensive Playwright run used a live browser against the real API and Phase 3 SQL Server database. Result: **1 passed (47.5s)**. It covered all 27 requested workflows, including admin/student login, student and portal account lifecycle, housing hierarchy and placement, occupied-bed rejection, transfer, fees and payment reversal, leave request/review, entry/exit, employee management, departure, CSV, print-to-PDF, audit history, role boundaries and theme persistence. Exact assertions are listed in [`browser-uat-results.md`](docs/acceptance/browser-uat-results.md).

The browser checked 360/390/768/1024/1440/1920 px layouts with no horizontal page overflow. Actual screenshots were visually reviewed for dashboard, student profile, housing, finance, leave, reports, audit, departure, dark theme, mobile navigation, and all three printed report pages. The final PDF is 3-page A4, unencrypted, and legible; the CSV is non-empty.

**Product defect fixed:** after a housing placement, the resident picker could stay stale because `HousingPage` invalidated `['students']` while the UI reads `['student-options']`. The mutation now invalidates the correct option query, and the UAT checks placement/transfer state. **CSRF cache defect fixed:** frontend API code now refreshes the cached CSRF token across login/logout transitions; the Vitest regression covers the transition. The startup script waits for SQL readiness rather than only checking that the API process is alive.

Screenshot evidence is in [`docs/screenshots/phase3/`](docs/screenshots/phase3/). Principal evidence: [dashboard](docs/screenshots/phase3/dashboard-admin.png), [housing](docs/screenshots/phase3/housing-after-transfer.png), [finance](docs/screenshots/phase3/finance-after-settlement-and-reversal.png), [audit](docs/screenshots/phase3/audit-after-uat.png), [dark theme](docs/screenshots/phase3/dashboard-dark-after-uat.png), [mobile menu](docs/screenshots/phase3/mobile-navigation-after-uat.png), [CSV](docs/screenshots/phase3/phase3-financial-report.csv), and [print PDF](docs/screenshots/phase3/phase3-financial-report-print.pdf).

Keyboard evidence is limited to the sign-in form. A full keyboard, screen-reader and WCAG audit of every operational page was not performed. No further visual defect was confirmed in the inspected screens.

## 8. Security findings

| Control | Evidence and result | Status |
|---|---|---|
| Authentication/password storage | ASP.NET Core `PasswordHasher`; generic failed-login response; login fixed-window limiter is 8 requests/minute per IP; stored login failure/lockout paths | PASS — code review and authentication tests |
| Session and CSRF | HTTP-only SameSite=Lax session and antiforgery cookies; production `SecurePolicy.Always`; mutating requests require `X-XSRF-TOKEN`; login/logout token-cache regression passed | PASS — local behavior/configuration |
| Authorization/IDOR | Role policies and linked-student ownership checks; own resource allowed, cross-student and admin-only routes denied | PASS — API and browser checks |
| SQL injection | Dapper stored-procedure calls and parameter objects used for data values; no dynamic SQL sink identified in reviewed data-store paths | PASS — static review; no dedicated injection payload suite |
| XSS | React renders values as text; static search found no `dangerouslySetInnerHTML`, `innerHTML` assignment or `document.write` in `frontend/src` | PASS — static review; malicious payload tests NOT TESTED |
| CSRF/session cookie policy | Antiforgery token header and cookie behavior verified; cookies are `HttpOnly`/`SameSite=Lax`; local dev may use HTTP | PASS — local scope |
| Secrets and submission hygiene | No private-key/cloud-token matches found. `.env.example` contains templates only. Local UAT credential state is under ignored `.yys-run/` and was excluded from the bundle; no `.env`, database backup, build output, or test cache is in `submission/` | PASS — file/path review |
| Dependency advisories | npm audit: 0 info/low/moderate/high/critical advisories; `dotnet list package --vulnerable --include-transitive`: no vulnerable packages reported | PASS — scan results at verification time |
| Full penetration/production TLS review | No dynamic penetration test, full malicious-input suite, production TLS/header scan, or hosted security pipeline was run | NOT TESTED |

Connection-string examples in documentation use local Windows integrated authentication and a sample database name; they contain no password credential. The local Phase 3 UAT credential file is intentionally not copied or linked in the report.

## 9. Actual screenshot and export list

All files below were produced by browser UAT or its browser print flow and are included in the submission bundle:

- [`dashboard-admin.png`](docs/screenshots/phase3/dashboard-admin.png), [`student-profile-edited.png`](docs/screenshots/phase3/student-profile-edited.png)
- [`housing-after-transfer.png`](docs/screenshots/phase3/housing-after-transfer.png), [`finance-after-settlement-and-reversal.png`](docs/screenshots/phase3/finance-after-settlement-and-reversal.png)
- [`student-leave-requests.png`](docs/screenshots/phase3/student-leave-requests.png), [`leave-review-results.png`](docs/screenshots/phase3/leave-review-results.png)
- [`reports-after-uat.png`](docs/screenshots/phase3/reports-after-uat.png), [`audit-after-uat.png`](docs/screenshots/phase3/audit-after-uat.png)
- [`departure-history-after-uat.png`](docs/screenshots/phase3/departure-history-after-uat.png), [`dashboard-after-departure.png`](docs/screenshots/phase3/dashboard-after-departure.png)
- [`dashboard-dark-after-uat.png`](docs/screenshots/phase3/dashboard-dark-after-uat.png), [`mobile-navigation-after-uat.png`](docs/screenshots/phase3/mobile-navigation-after-uat.png)
- [`phase3-financial-report.csv`](docs/screenshots/phase3/phase3-financial-report.csv), [`phase3-financial-report-print.pdf`](docs/screenshots/phase3/phase3-financial-report-print.pdf), rendered print pages [`1`](docs/screenshots/phase3/phase3-financial-report-print-page-1.png), [`2`](docs/screenshots/phase3/phase3-financial-report-print-page-2.png), [`3`](docs/screenshots/phase3/phase3-financial-report-print-page-3.png)

## 10. Remaining limitations and blockers

There is no current environment blocker to local project execution. The following coverage remains open and is classified explicitly:

- **PARTIAL:** full invalid/missing/duplicate/boundary/status-transition/rollback matrix for every stored procedure. All 35 names were invoked; see the procedure matrix for the coverage per procedure.
- **PARTIAL:** 3NF is supported by design and schema review, not a formal functional-dependency proof.
- **NOT TESTED:** malicious XSS/injection payload suite beyond the parameterization and sink review; dynamic penetration testing; complete app-wide keyboard/screen-reader audit.
- **NOT TESTED:** hosted GitHub Actions, production deployment, load/performance testing, and remote repository configuration. The user explicitly prohibited external push and deployment.
- **Git readiness:** `.gitignore` excludes environment files, credentials, generated output, local runtime state, temporary PDF renders and test output. The workspace has no `.git` directory and has not been initialized; there is no hosted/remote status to claim.

## 11. Local startup and URLs

The project startup script was exercised from a clean application-process state. It builds the Release API, starts only its marked local API/Vite processes, waits on database readiness and frontend response, and `scripts/stop.ps1` stops only those marked processes. Both services were stopped after verification.

To reopen the retained Phase 3 UAT database locally:

```powershell
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__YYS = 'Server=lpc:localhost\SQLEXPRESS;Database=YYS_Phase3_UAT_20261211;Integrated Security=true;Encrypt=false;TrustServerCertificate=true'
.\scripts\start.ps1 -ApiPort 5056 -FrontendPort 5191
```

Observed during the accepted startup/UAT run:

- Frontend: [http://localhost:5191](http://localhost:5191) (login: `/login`)
- API: [http://localhost:5056](http://localhost:5056)
- SQL readiness: [http://localhost:5056/health/ready](http://localhost:5056/health/ready)

Stop the project processes with:

```powershell
.\scripts\stop.ps1
```

The documented default ports are API `5055` and frontend `5173`. For a new local development database, follow the setup and first-administrator steps in [`README.md`](README.md); do not point setup at an existing database because the setup script intentionally refuses to overwrite one.

## 12. Submission bundle

The self-contained [`submission/`](submission/) directory includes **152 files**: source, SQL schema/seed/queries/procedures/triggers/transactions/tests, academic report, ER/architecture diagrams, original university specification, Phase 3 acceptance matrices, screenshots, CSV and print PDF. Local credentials, `.yys-run`, database files/backups, build/dependency output and Playwright caches are not included. The file count and contents are recorded in `submission/README.md` and `SUBMISSION_CHECKLIST.md`.
