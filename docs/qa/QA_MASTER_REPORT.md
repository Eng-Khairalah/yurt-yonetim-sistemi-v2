# Phase 6 QA master report

**Run date:** 12 December 2026, Europe/Istanbul
**Overall result:** Functional and database checks passed; high-volume concurrent reads completed without errors. Concurrent dashboard, fee-balance, and financial-report requests slowed under the measured burst; see the performance report.

## Scope

The verification used three isolated SQL Server databases:

- `YYS_QA` for the backend integration suite and the SQL-backed browser journey.
- `YYS_Demo_Realistic` for the realistic fictional dataset.
- `YYS_StressTest` for a 5,000-student high-volume dataset and read-only performance checks.

The existing `YYS_Demo`, Phase 2, Phase 3, and academic evidence databases were not targeted. All generated contact fields are synthetic. Student and employee phone values in the Phase 6 datasets are null. Generated addresses use `example.com` or `example.invalid`.

## Verification results

| Check | Result |
| --- | --- |
| .NET unit tests | 4 passed, 0 failed |
| SQL integration tests against `YYS_QA` | 8 passed, 0 failed, 0 skipped |
| Frontend unit tests | 6 files, 15 tests passed |
| Frontend lint | Passed |
| Production frontend build | Passed; 3,053 modules transformed |
| Standalone login and keyboard-focus browser checks | 2 passed |
| SQL-backed browser acceptance journey | 1 passed in 1.2 minutes |
| High-volume browser smoke and responsive check | 1 passed; 42 API responses, no page errors or 5xx responses |
| SQL constraints | `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` returned no violations for all three Phase 6 databases |
| Realistic seed rerun | Idempotence confirmed; no duplicate rows |
| Stress seed rerun | Idempotence confirmed; no duplicate rows |

## Browser coverage

The SQL-backed journey exercised student creation and editing, student account setup, status changes, dormitory/building/floor/room creation, room and bed maintenance states, placement and transfer, fee creation, partial and full payments, payment reversal and settlement, employee creation and status changes, staff-role access control, student self-service and record-scope checks, leave submission and review, entry/exit recording, reports, CSV export, print export, audit history, departure guards, theme persistence, keyboard-visible focus, and responsive widths of 360, 390, 768, 1024, 1440, and 1920 pixels.

The high-volume browser smoke used `YYS_StressTest` and checked the dashboard, students, fees, payments, access logs, occupancy, and financial report routes. It also ran the dashboard at 360, 768, and 1440 pixels and sent one bounded 28-request concurrent read burst.

## Data safety

The realistic and stress seed scripts validate `DB_NAME()` before any writes. The QA and stress administrator credentials are stored only in ignored `.yys-run` files. They are not logged, committed, or included in the reports. The human-review demo has its own local temporary administrator credential file.

Detailed test cases, row counts, performance measurements, and screenshots are linked from the [QA index](README.md).
