# Requirement Traceability Matrix

Current status combines the original academic requirements and Phase 5 findings. Exact evidence and limits are in [academic traceability](docs/acceptance/academic-traceability.md), [human UAT findings](docs/acceptance/HUMAN_UAT_FINDINGS.md), and the [integrated acceptance report](FINAL_ACCEPTANCE_REPORT.md). The Phase 2 report is retained as a historical snapshot.

| Requirement | Implementation | Actual verification evidence | Status |
|---|---|---|---|
| SQL Server schema and seed | `database/schema`, views, procedures, triggers, seed, setup script | 25 tables, 25 PKs, 36 trusted FKs, 18 CHECKs, 20 UNIQUE constraints, 31 DEFAULTs, 35 procedures, 18 triggers, 5 views; integrity check clean | PASS |
| Relational 3NF and ERD | Schema, data dictionary, [`erd.mmd`](docs/diagrams/erd.mmd), Turkish academic report | Keys and alternate unique keys catalogued for all 25 relations; dependencies and conditional filtered index semantics documented | PASS — schema-level analysis |
| Academic SQL query requirements | `database/queries/07_academic_queries.sql` | 18 explained query batches executed against SQL Server | PASS |
| Stored procedures and invalid cases | `database/procedures`, SQL smoke test and transaction suite | All 35 names invoked; critical workflows, selected invalid/missing/duplicate/boundary conditions and transaction state checked | PARTIAL — not every negative combination for every procedure |
| Trigger behavior | `database/triggers`, `database/tests` | 16 audit I/U/D triggers received multi-row checks; immutable payment ledger and historical-bed guard verified | PASS for listed coverage |
| Transaction and concurrency rules | Procedures and `database/transactions` | Placement, transfer, payment, departure success/failure and rollback checked; four independent-connection scenarios passed in three repeat groups | PASS |
| Authentication and authorization | ASP.NET Core API, session and CSRF handling, SQL login procedure | Admin and linked-student journeys; own-data boundaries, cross-student 403s, denied student admin access, inactive linked user rejection | PASS for tested scope |
| API data/search behavior | `backend/src/YYS.API`, Dapper store, server-side query contracts | 18 authenticated GET routes passed; available-bed impossible search returns 0 after SQL precedence fix | PASS |
| Functional browser workflow | `frontend`, API, SQL | SQL-backed Playwright journey passed with 27 business interactions; login and keyboard-focus checks passed 2/2 | PASS |
| Human UAT, accessibility and responsive UX | Shared components, selectors, date controls, command palette, grouped navigation, responsive design | Ten findings recorded; Ctrl+K page navigation test passed; viewport widths 360/390/768/1024/1440/1920 checked; no page overflow; Turkish date/theme/dashboard smoke passed | PASS for tested scope; full assistive-technology review remains |
| Dedicated demo data | `YYS_Demo`, local-only database | SQL confirmed 60 students, 60 placements, 50 active residents, 50 payments, 8 leave requests, 1 admin; Phase 2/3 DBs ONLINE and preserved | PASS |
| Local regression | .NET, SQL, frontend | 4 unit + 8 SQL integration; 15 Vitest; lint and production build; 27-flow E2E; 2 login/keyboard tests | PASS |
| Academic university specification | `2026_2027_VTYS_Proje.pdf`, report and traceability | Three-page specification reviewed; criteria mapped with actual evidence and limitations | PASS |
| Repository publication and hosted CI | .github/workflows/ci.yml, Git and GitHub | Public repository main branch; hosted Actions run 48994108092 passed for commit 01cf5cfa4faaee4d17684765bf64eff5580a5d65 | PASS — details and initial CI fixes in [GITHUB_PUBLICATION_REPORT.md](GITHUB_PUBLICATION_REPORT.md) |
| External production deployment | — | Not in scope and not performed | NOT PERFORMED |
