# YYS Phase 2 — Historical Verification Report

> **Phase 2 snapshot; superseded for current acceptance by [`FINAL_ACCEPTANCE_REPORT.md`](FINAL_ACCEPTANCE_REPORT.md).** This report records the state and scope at the end of Phase 2. Its statement that the university PDF was unavailable and its then-current dependency-scan/trigger limitations must not be read as Phase 3 results. Phase 3 reviewed the PDF in the workspace, ran the full audit-trigger matrix, and completed local advisory scans; see the current report and matrices.

**Verification date:** 2026-12-11  
**Workspace:** E:\AAAA  
**Overall result:** Core local SQL-backed workflows PASS. Academic specification compliance is BLOCKED because the supplied university PDF is absent. Package advisory scans are BLOCKED by DNS; hosted CI and several exhaustive test matrices are NOT TESTED.

PASS applies only to the stated test scope; it does not imply exhaustive security certification or production readiness.

## 1. Environment and database

| Item | Observed value | Status |
|---|---|---|
| Operating environment | Windows PowerShell | PASS |
| .NET SDK | 10.0.402 | PASS |
| Node.js / npm | 26.15.0 / 11.21.3 | PASS |
| sqlcmd | 1.10.0 | PASS |
| SQL Server | SQL Server Express 2025, 17.0.1165.4 | PASS |
| Instance / authentication | localhost\SQLEXPRESS, Windows integrated authentication over local shared memory (lpc:) | PASS |
| Verification database | YYS_Phase2_Verification_20261211_02 | PASS |
| Existing project databases | Preserved; no existing database was reset or deleted | PASS |
| Git metadata | No .git directory; git status --short returned “not a git repository” | NOT TESTED |

The verification database was created separately for this work and initialized from the project SQL. Seed data was checked before workflow testing. The clean seed baseline was 60 fictional students, 2 dormitories, 4 buildings, 8 floors, 32 rooms, 128 beds, 12 employees, 50 active placements, and 78 free beds. Browser and concurrency workflows added test records. At the end, the verification database contained 65 students, 2 users, and 50 active placements. All identities and workflow records are fictional.

## 2. Database initialization and schema audit

| Object or control | Actual result | Status |
|---|---:|---|
| Tables | 25 | PASS |
| Foreign keys | 36 | PASS |
| CHECK constraints | 18 | PASS |
| DEFAULT constraints | 31 | PASS |
| Primary keys | 25 | PASS |
| UNIQUE constraints | 20 | PASS |
| Total constraints above | 130 | PASS |
| Additional unique indexes | 5 | PASS |
| Stored procedures installed | 35 | PASS |
| Triggers installed | 18 | PASS |
| Views installed | 5 | PASS |
| Foreign keys disabled or untrusted | 0 | PASS |
| DBCC CHECKCONSTRAINTS | No violations reported | PASS |
| Documented academic query batches | 18, all executed against the isolated database | PASS |

Schema review confirmed the filtered unique index UX_Students_User permits multiple students without portal accounts while ensuring a linked user is unique. Active placement uniqueness is enforced for student and bed. Payment values use decimal types and the payment ledger is append-only with reversal records. The ER diagram and column dictionary were compared with SQL metadata.

The design was reviewed for 3NF and redundant stored data. This was a code/schema review rather than a formal normalization proof. Query plans, index usage under production load, and database performance benchmarks were not measured.

### SQL query requirements

The 18 query batches in database/queries/07_academic_queries.sql ran successfully. The source includes INNER JOIN and LEFT JOIN examples, GROUP BY and HAVING, subqueries, and SUM, AVG, COUNT, MIN, and MAX. The query set was checked against its stated academic requirements.

## 3. Stored procedure smoke results

The rollback-only smoke script invoked every installed procedure. It reached its final success message with sqlcmd error-on-failure enabled; valid-path fixtures were rolled back. Selected invalid inputs were checked for expected SQL errors. This is a smoke pass, not a full invalid, missing-record, duplicate, authorization, and status-transition matrix for every procedure.

| Procedure | Result |
|---|---|
| usp_AssignStudentToBed | PASS — valid assignment smoke path |
| usp_BootstrapAdmin | PASS — duplicate administrator rejected as expected |
| usp_CancelLeave | PASS — valid cancellation smoke path |
| usp_ChangePassword | PASS — valid password-hash update smoke path |
| usp_CreateBuilding | PASS — valid creation smoke path |
| usp_CreateDormitory | PASS — valid creation smoke path |
| usp_CreateEmployee | PASS — valid creation smoke path |
| usp_CreateFloor | PASS — valid creation smoke path |
| usp_CreateRoom | PASS — valid room and bed creation smoke path |
| usp_CreateStudentFee | PASS — valid fee creation smoke path |
| usp_CreateStudentLogin | PASS — valid linked portal creation smoke path |
| usp_CreateUser | PASS — valid account path; unlinked Student role rejected as expected |
| usp_DeleteUnusedBed | PASS — valid unused-bed deletion smoke path |
| usp_GetFinancialReport | PASS — valid report path; reversed date range rejected as expected |
| usp_GetOccupancyReport | PASS — valid report smoke path |
| usp_GetUserForLogin | PASS — valid lookup smoke path |
| usp_ProcessDeparture | PASS — valid departure smoke path |
| usp_RecordEntryExit | PASS — valid entry and exit smoke paths |
| usp_RecordLoginFailure | PASS — valid failure-count smoke path |
| usp_RecordLoginSuccess | PASS — valid reset smoke path |
| usp_RecordPayment | PASS — valid payment paths; zero amount rejected as expected |
| usp_RegisterStudent | PASS — valid registration smoke path |
| usp_RequestLeave | PASS — valid request smoke path |
| usp_ReversePayment | PASS — valid reversal smoke path |
| usp_ReviewLeave | PASS — valid approval path; invalid decision rejected as expected |
| usp_SetBedState | PASS — valid state changes; invalid state rejected as expected |
| usp_SetEmployeeStatus | PASS — valid status transitions smoke path |
| usp_SetRoomOperationalState | PASS — valid changes; invalid state rejected as expected |
| usp_SetStudentStatus | PASS — valid status changes; invalid status rejected as expected |
| usp_SetSystemSetting | PASS — valid setting update; zero-day limit rejected as expected |
| usp_SetUserRole | PASS — valid role assignment and removal smoke paths |
| usp_SetUserStatus | PASS — valid status changes smoke path |
| usp_TransferStudent | PASS — valid transfer smoke path |
| usp_UpdateEmployeeAssignment | PASS — valid assignment update smoke path |
| usp_UpdateStudent | PASS — valid rowversion-protected update smoke path |

A full per-procedure matrix for missing records, duplicate records, unauthorized operations, and all invalid transitions remains NOT TESTED.

## 4. Trigger and transaction verification

Direct SQL tests passed for multi-row student audit INSERT, UPDATE, and DELETE operations; payment ledger INSERT auditing; rejection of payment UPDATE and DELETE; and rejection of deleting a bed with placement history. Procedure smoke and API workflows also exercised audit triggers on other entities.

**Trigger status:** PASS for the direct cases above. The complete direct INSERT/UPDATE/DELETE matrix for every trigger, including a multi-row case per trigger and exhaustive recursion/rollback checks, is NOT TESTED.

database/transactions/06_transaction_scenarios.sql passed successful placement, transfer, payment, and departure scenarios inside rollback-only fixtures. Invalid assignment, historically invalid transfer, overpayment, and departure with an open balance were rejected. The failed transfer check confirmed the previous placement remained active. Payment reversals and application departures were also verified through live SQL-backed API workflows.

## 5. Concurrency

The SQL integration tests used independent database connections for these four races:

1. Two students assigning the same bed.
2. One student assigned to two beds simultaneously.
3. Concurrent payments against the same fee balance.
4. Concurrent transfers for the same student.

All four passed in the primary integration run and in three additional complete repeat groups (12 additional scenario executions; 16 total across the primary run and repeats). SQL uniqueness, locking, and transaction behavior prevented duplicate active placements and overpayment. No concurrency test was skipped.

## 6. Backend, frontend, and API results

| Check | Result | Status |
|---|---|---|
| .NET Release build | 0 warnings, 0 errors | PASS |
| .NET unit tests | 4 passed | PASS |
| SQL Server integration tests | 7 passed, 0 failed, 0 skipped | PASS |
| Frontend ESLint | Passed | PASS |
| Vitest / React Testing Library | 4 files, 6 tests passed | PASS |
| Vite production build | Passed | PASS |
| Playwright Chromium login smoke | 1 passed | PASS |

The live SQL-backed API returned HTTP 200 for all 18 authenticated GET routes: /dashboard, /students, /students/1, /rooms, /beds, /beds/available, /fees/types, /fees/balances, /payments, /leaves, /access-logs, /employees, /reports/occupancy, /reports/financial, /users, /roles, /audit-logs, and /settings.

Representative write and authorization results included student registration and transfer (201), duplicate assignment and overpayment (409), invalid date range (400), linked student access to their own profile (200), access to another student's profile (403), and a student request to open /users (403). The API route matrix was not an exhaustive positive/negative test of every endpoint and input.

## 7. Browser workflows and interface review

A real browser session used the isolated SQL Server database. The administrator flow registered a student, assigned and transferred a bed, created a fee, recorded partial and remaining payments, reversed a payment, created and approved a leave, recorded exit and entry, and processed departure. A future leave blocked premature departure; after the leave ended, departure succeeded. The student status changed to Departed, the bed was released, and placement, fee, payment/reversal, leave, movement, departure, and audit history remained available. CSV export and the browser print action were exercised.

The student portal was also checked for linked-account scope. The student could access their own profile and fees while cross-student access and user administration were denied. These multi-step workflows were manually exercised; the single automated Playwright test covers login only.

The implemented screens inspected included login, dashboard, student list and profile, housing, fees/payments, leave, entry/exit, employees, reports, user and role administration, audit history, account settings, and departure history. Light and dark dashboard states and form states were captured. Widths 360, 390, 768, 1024, 1440, and 1920 pixels were checked; no document-level horizontal overflow appeared. The report layout was refined so its five-column occupancy table remained readable at desktop width; the mobile drawer was verified at 360 pixels.

The application UI uses Turkish labels and TRY formatting. Date and date-time inputs use native browser controls, whose display format can follow browser/OS locale. Cross-OS date control formatting was NOT TESTED; the captured browser showed a locale-specific native date/time representation.

## 8. Security review

| Area | Finding | Status |
|---|---|---|
| SQL construction | Dapper parameters and stored procedures are used in reviewed data-access paths | PASS — code review scope |
| Password and session handling | ASP.NET Core password hashing, HTTP-only cookies, antiforgery checks, and login throttling are present | PASS — code review scope |
| Role/resource access | Admin and linked-student workflows checked; own-profile 200, cross-profile 403, student /users 403 | PASS — tested cases |
| Student lifecycle | Inactive linked student accounts do not receive Student role rows at login; SQL integration regression passed | PASS |
| SQL error details | SQL exceptions map to fixed allowlisted Turkish messages for departure clearance; other SQL details remain generic | PASS |
| Dependency advisory scans | npm and NuGet advisory endpoints could not resolve because DNS/network access was unavailable | BLOCKED |
| Dedicated penetration testing | No formal penetration or exploit suite was run | NOT TESTED |
| Production security configuration | No production deployment or remote CORS/TLS/session review was performed | NOT TESTED |

No credentials or bootstrap tokens were added to the submission bundle. The sample database contains fictional identities.

## 9. Performance measurements

The Vite production build completed. The two largest emitted JavaScript chunks measured 445.59 kB raw (139.36 kB gzip) for the main index bundle and 396.99 kB raw (113.20 kB gzip) for the chart bundle. Database query latency, load capacity, and browser performance traces were not collected. Bundle splitting beyond the current emitted chunks remains a possible optimization.

## 10. Defects fixed

- Added a Dapper DateOnly type handler so SQL Server DATE values map correctly to API read models; SQL integration coverage now checks student and fee read models.
- Filtered login role rows so a linked inactive student cannot authenticate with a Student role.
- Replaced the nullable Students.UserId unique constraint with a filtered unique index, allowing many unlinked students and at most one student per linked account.
- Replaced broad SQL exception detail exposure with a fixed allowlist of safe departure-clearance messages.
- Added independent-connection concurrency regression tests for placement, payments, and transfer.
- Refined the report grid so the occupancy table remains readable on desktop and stacks on narrower screens.
- Hardened Windows startup and stop scripts with port conflict checks, configurable ports, health checks, and exact process markers so stop only targets processes started by the script.

## 11. Academic compliance matrix

This matrix reflects project files and the supplied Phase 2 prompt. It cannot replace comparison with the original university specification PDF.

| Requirement | Evidence | Status |
|---|---|---|
| SQL Server database | Isolated SQL Server Express database initialized and exercised | PASS |
| Primary and foreign keys | 25 PKs and 36 FKs; all enabled/trusted | PASS |
| Database constraints | 18 CHECK, 31 DEFAULT, 20 UNIQUE constraints, plus keys and indexes | PASS |
| 3NF review | Schema/design review; not formal proof | PASS — reviewed |
| ER diagram | Editable Mermaid source at docs/diagrams/erd.mmd | PASS |
| Meaningful sample data | Fictional seed verified; counts recorded above | PASS |
| At least 10 SQL queries | 18 documented query batches executed | PASS |
| INNER JOIN and LEFT JOIN | Present in academic query file | PASS |
| GROUP BY and HAVING | Present and executed | PASS |
| Subqueries | Present and executed | PASS |
| SUM, AVG, COUNT, MIN, MAX | Present and executed | PASS |
| Parameterized stored procedures | 35 installed; rollback smoke invoked every procedure | PASS — smoke scope |
| At least two multi-table procedures | Registration, placement, transfer, payment, and departure workflows span related tables | PASS — code/test review |
| INSERT/UPDATE/DELETE triggers | 18 installed; representative direct DML checks passed | PASS — implementation; full matrix NOT TESTED |
| Explicit transaction, COMMIT, ROLLBACK | Procedures and transaction scenarios include commit/rollback paths; scripts executed | PASS |
| Successful and unsuccessful scenarios | SQL scripts and live API workflows exercised both | PASS |
| Functional UI | SQL-backed browser workflows and screen review | PASS |
| Complete project report | Turkish academic report and this verification report included | PASS |
| Required SQL files | Schema, seed, views, procedures, triggers, query, test, and transaction scripts included | PASS |
| Original university requirements | 2026_2027_VTYS_Proje.pdf not present in workspace | BLOCKED |

## 12. Blockers and remaining verification

- **BLOCKED:** The authoritative 2026_2027_VTYS_Proje.pdf was not present, so exact requirement-by-requirement academic compliance cannot be certified.
- **BLOCKED:** npm and NuGet advisory services were unreachable due DNS/network restrictions; no clean dependency audit result is claimed.
- **NOT TESTED:** Hosted GitHub Actions. No remote workflow was started.
- **NOT TESTED:** Exhaustive invalid/missing/duplicate/status-transition tests for every stored procedure and every API route.
- **NOT TESTED:** Complete direct trigger DML matrix across every trigger, exhaustive recursion checks, and per-trigger rollback cases.
- **NOT TESTED:** Formal penetration testing, production deployment configuration, cross-OS native date formatting, production load/performance profiling, and query plan/index tuning.
- **NOT TESTED:** Git status or diff; the workspace has no Git metadata.

## 13. Startup and local URLs

Prerequisites: .NET 10 SDK, Node.js 22.12 or newer, npm, SQL Server 2019 or newer, sqlcmd, and PowerShell. The scripts were parsed and locally exercised. setup-database.ps1 refuses an existing target database; choose a fresh name.

Initialize a new database with:

    .\scripts\setup-database.ps1 -Server 'lpc:localhost\SQLEXPRESS' -DatabaseName YYS_Local_Dev

Set the connection and local origins in the current PowerShell session, then run:

    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:ConnectionStrings__YYS = 'Server=lpc:localhost\SQLEXPRESS;Database=YYS_Local_Dev;Integrated Security=true;Encrypt=true;TrustServerCertificate=true'
    $env:AllowedOrigins__0 = 'http://localhost:5173'
    $env:VITE_API_URL = 'http://localhost:5055'
    .\scripts\start.ps1

The default local URLs are frontend http://localhost:5173 and API http://localhost:5055. During verification, those ports conflicted with an unrelated listener, so configurable ports were used: frontend http://localhost:5191 and API http://localhost:5056. Use .\scripts\stop.ps1 to stop the exact processes started by start.ps1. The verified services were stopped after evidence capture. No remote repository was changed and nothing was deployed.

For the full local suite, initialize a disposable SQL database and set YYS_TEST_CONNECTION explicitly before running:

    $env:YYS_TEST_CONNECTION = 'Server=lpc:localhost\SQLEXPRESS;Database=YYS_Local_Dev;Integrated Security=true;Encrypt=false;TrustServerCertificate=true'
    .\scripts\test.ps1

## 14. Key files created or updated

- backend/src/YYS.Infrastructure/SqlDateOnlyTypeHandler.cs and SqlYysDataStore.cs
- backend/src/YYS.API/YysExceptionHandler.cs
- database/schema/01_schema.sql
- database/procedures/03b_extended_procedures.sql
- database/tests/02_procedure_smoke_tests.sql
- backend/tests/YYS.IntegrationTests/SqlContractTests.cs
- frontend/src/pages/ManagementPages.tsx and frontend/src/styles.css
- scripts/start.ps1, scripts/stop.ps1, scripts/test.ps1
- .env.example, .gitignore, README.md
- docs/academic/ProjeRaporu.md, TRACEABILITY.md, SUBMISSION_CHECKLIST.md
- docs/screenshots/phase2/ (real browser captures and CSV evidence)
- submission/ (organized source, SQL, documentation, and evidence copy)

## Phase 5 addendum — 2026-12-12

This file retains the Phase 2 results above as a historical record. The current integrated acceptance results are in [`FINAL_ACCEPTANCE_REPORT.md`](FINAL_ACCEPTANCE_REPORT.md).

- Phase 2 and Phase 3 databases remained separate; Phase 5 Demo and SQL regression work used `YYS_Demo` and the isolated `YYS_Test` clone.
- The available-bed SQL search precedence defect and its query-cache invalidation companion were corrected; a zero-match SQL integration regression was added.
- Turkish date/confirmation handling, student edit initialization, audit labels, searchable student/bed controls, data pagination, dashboard currency labels, and Demo screenshots are documented in [`HUMAN_UAT_FINDINGS.md`](docs/acceptance/HUMAN_UAT_FINDINGS.md) and [`PHASE5_UIUX_REFINEMENT.md`](docs/acceptance/PHASE5_UIUX_REFINEMENT.md).
- Latest completed local suite: .NET Release build; 4 unit tests; 8 SQL integration tests; frontend lint; 15 Vitest tests; TypeScript/Vite production build; SQL-backed Playwright UAT with 27 business interactions; login/keyboard 2/2.
- The academic report now lists keys for all 25 relations and explains alternate keys, conditional filtered indexes, and the principal functional dependencies and decomposition.
- Human review Demo remains running at http://localhost:5173; backend health/readiness and Swagger at http://localhost:5055 returned HTTP 200. It uses local SQL Server Express instance lpc:localhost\SQLEXPRESS and YYS_Demo; no Phase 2/3 or Demo database was reset or reseeded during publication. GitHub publication is complete; hosted CI run 48994108092 passed on commit 01cf5cfa4faaee4d17684765bf64eff5580a5d65. No production deployment was performed.


