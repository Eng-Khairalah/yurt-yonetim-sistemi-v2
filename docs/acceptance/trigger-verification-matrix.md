# Trigger Verification Matrix — Phase 3

**Database:** `YYS_Phase3_UAT_20261211` on local SQL Server Express. The catalog query reported 18 triggers: 16 audit triggers handling `INSERT`, `UPDATE`, and `DELETE`; one payment-ledger trigger handling all three events; and one historical-bed delete guard. `01_trigger_tests.sql` ran against the isolated Phase 3 database. Fixture transactions were rolled back. No pre-existing user rows were deleted.

For the 16 audit triggers, the direct matrix used multi-row insert/update/delete operations and checked exact audit-row deltas. Shared invalid-data cases exercised FK/CHECK rejection and rollback; those shared cases do not claim a distinct malformed fixture for every table. Audit inserts participate in the originating transaction, so rollback leaves neither the business change nor its audit rows committed.

| Trigger | Table | Events | Purpose | Valid scenario and actual result | Invalid scenario and actual result | Transaction behavior | Status |
|---|---|---|---|---|---|---|---|
| `trg_AccessLogs_Audit_IUD` | AccessLogs | INSERT, UPDATE, DELETE | Retain movement history changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes were rejected without committed business/audit rows | Audit follows caller transaction; rollback verified | PASS |
| `trg_Beds_Audit_IUD` | Beds | INSERT, UPDATE, DELETE | Audit bed and availability changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Buildings_Audit_IUD` | Buildings | INSERT, UPDATE, DELETE | Audit residence hierarchy changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Departures_Audit_IUD` | Departures | INSERT, UPDATE, DELETE | Preserve departure change history | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Dormitories_Audit_IUD` | Dormitories | INSERT, UPDATE, DELETE | Audit dormitory catalog changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_EmployeeAssignments_Audit_IUD` | EmployeeAssignments | INSERT, UPDATE, DELETE | Audit staff assignment changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Employees_Audit_IUD` | Employees | INSERT, UPDATE, DELETE | Audit employee changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Floors_Audit_IUD` | Floors | INSERT, UPDATE, DELETE | Audit floor catalog changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_LeaveRequests_Audit_IUD` | LeaveRequests | INSERT, UPDATE, DELETE | Retain leave request/review history | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Payments_ImmutableLedger` | Payments | INSERT, UPDATE, DELETE | Audit new ledger entries and make payment history append-only | Multi-row INSERT produced expected audit entries | UPDATE and DELETE raised SQL error 51011; payment and audit state remained unchanged | Rejected DML rolled back; verified against row/audit state | PASS |
| `trg_Placements_Audit_IUD` | Placements | INSERT, UPDATE, DELETE | Retain placement history | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Rooms_Audit_IUD` | Rooms | INSERT, UPDATE, DELETE | Audit room and capacity-catalog changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_StudentFees_Audit_IUD` | StudentFees | INSERT, UPDATE, DELETE | Audit student fee changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Students_Audit_IUD` | Students | INSERT, UPDATE, DELETE | Audit student identity/status changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_SystemSettings_Audit_IUD` | SystemSettings | INSERT, UPDATE, DELETE | Audit administrative setting changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_UserRoles_Audit_IUD` | UserRoles | INSERT, UPDATE, DELETE | Audit role assignment changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Users_Audit_IUD` | Users | INSERT, UPDATE, DELETE | Audit user-account changes | Multi-row I/U/D produced the expected audit deltas | Shared invalid FK/CHECK writes rejected; no partial rows committed | Audit follows caller transaction; rollback verified | PASS |
| `trg_Beds_PreventHistoricalDelete` | Beds | DELETE | Prevent deletion of a bed referenced by history | Unreferenced bed deletion is covered by the procedure smoke path | Historical-bed delete raised SQL error 51010; bed, placement, and audit history were preserved | Rejected delete left rows and audit counts unchanged | PASS |

## Test artifacts

- [`01_trigger_tests.sql`](../../database/tests/01_trigger_tests.sql)
- [`03_trigger_acceptance_matrix.sql`](../../database/tests/03_trigger_acceptance_matrix.sql) (all 16 audit triggers, multi-row insert/update/delete, shared constraint and rollback checks)
- [`02_procedure_smoke_tests.sql`](../../database/tests/02_procedure_smoke_tests.sql) (also covers the unused-bed procedure path)
- [`06_transaction_scenarios.sql`](../../database/transactions/06_transaction_scenarios.sql)

`DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` completed without reported violations after test execution.
