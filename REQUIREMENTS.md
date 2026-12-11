# YYS Requirements

## Scope
Turkish dormitory administration: students, infrastructure, placements and transfers, fees and payments, leave, entry/exit, employees, departures, reports, accounts, roles, settings, and audit.

## Roles
System Administrator; Dormitory Manager; Dormitory Staff; Accounting Staff; Security Staff; Student. Enforce authorization in the API and scope student accounts to their own records.

## Core business rules
1. One active placement per student and one per bed.
2. Students must be eligible; beds operational and free. Use SQL locking, transactions, and filtered unique indexes.
3. Room capacity is the number of beds; do not store a redundant occupancy count.
4. Transfers close old and create new placement plus history atomically.
5. Fees and payments are positive DECIMAL values. Reject overpayment; correct with reversal records.
6. Leave dates are ordered; reject overlapping pending or approved requests.
7. Entry and exit events alternate per student.
8. Departure requires financial clearance in release one and commits all changes atomically.
9. Preserve history. Restrict deletion where history references an entity.
10. Audit actor, action, entity key, UTC time, concise summary; omit credentials and tokens.

## Data and localization
SQL Server; NVARCHAR Turkish text; DECIMAL currency; DATE calendar dates; DATETIME2 UTC events; TRY and tr-TR display. English source identifiers. Fictitious development data without real identity numbers.

## Quality and security
Strict TypeScript, React/Vite, .NET 10, Dapper, Microsoft.Data.SqlClient, parameterized SQL, secure HTTP-only cookie sessions with CSRF protection, backend RBAC, server-side filtering/paging, ProblemDetails, validation, login throttling, accessible responsive light/dark UI.

## Academic requirements
Normalized ERD and dictionary; 15+ explained SQL queries; parameterized procedures; multi-row-safe triggers; transaction success and rollback examples; ordered scripts; direct SQL trigger tests; truthful test results.
