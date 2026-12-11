# Stored Procedure Verification Matrix — Phase 3

The live catalog and source define **35 distinct** `yys.usp_*` procedures. `database/tests/02_procedure_smoke_tests.sql` invoked all 35 names with `sqlcmd -b`; successful fixtures are rollback-only. Selected invalid cases were asserted. The transaction suite separately verifies critical failure-state preservation, and browser UAT covers user-facing business paths. The table distinguishes workflow evidence from mere invocation.

| Procedure | Valid-path evidence | Invalid/business evidence actually run | Status and remaining gap |
|---|---|---|---|
| `usp_RegisterStudent` | Smoke invocation; browser student registration | Required fields and duplicate/constraint cases are not exhaustively enumerated per procedure | PARTIAL — primary browser path passed |
| `usp_AssignStudentToBed` | Smoke and browser placement; dynamic dashboard/placement assertions | Occupied-bed rejection; concurrent same-bed and same-student/two-bed cases; failed placement left no partial assignment | PASS — critical path; all boundary variants not covered |
| `usp_TransferStudent` | Smoke and browser room transfer; transfer-history assertion | Invalid transfer date preserved prior active placement; concurrent transfers maintained one active placement and history | PASS — critical path; all boundary variants not covered |
| `usp_CreateStudentFee` | Smoke and browser fee creation | Full duplicate/missing/boundary matrix not run | PARTIAL |
| `usp_RecordPayment` | Smoke; partial and full payment browser flows; balance assertions | Zero/invalid amount rejected; overpayment rejected with no ledger row; concurrent payments did not exceed balance | PASS — critical path; all boundary variants not covered |
| `usp_ReversePayment` | Smoke and browser payment reversal; ledger shown in history | Duplicate/invalid reversal matrix not run | PARTIAL — primary reversal path passed |
| `usp_RequestLeave` | Smoke and two browser leave requests | Date/status boundary matrix not run per procedure | PARTIAL — primary request path passed |
| `usp_ReviewLeave` | Smoke; browser approve and reject paths | Invalid decision rejected in smoke test | PASS — primary decisions and one invalid value |
| `usp_CancelLeave` | Smoke invocation | Missing, duplicate, and invalid transition cases not run | PARTIAL — invocation only |
| `usp_RecordEntryExit` | Smoke; browser exit and entry registration with history checks | Invalid event/status matrix not run | PARTIAL — primary browser path passed |
| `usp_ProcessDeparture` | Smoke and browser departure; placement/history/dashboard assertions | Unpaid balance rejected with student still active; successful operation verified; transaction scenario preserved state on failure | PASS — critical path; all clearance conflicts not covered |
| `usp_DeleteUnusedBed` | Smoke invocation of unused-bed path | Historical-bed deletion blocked by trigger with SQL error 51010 and history preserved | PASS — procedure/trigger protection evidence; full missing-row matrix not run |
| `usp_GetOccupancyReport` | Smoke read path; dashboard/occupancy browser checks | Invalid filters/boundaries not fully tested | PARTIAL — report path only |
| `usp_GetFinancialReport` | Smoke and browser report/CSV/print output | Reversed date interval rejected in smoke test | PASS — primary report path and one invalid range |
| `usp_GetUserForLogin` | Smoke; admin and linked-student authentication | Inactive linked student could not authenticate using an additional role | PASS — authentication/role regression |
| `usp_RecordLoginFailure` | Smoke invocation | Lockout boundary and recovery timing not exhaustively tested | PARTIAL — invocation only |
| `usp_RecordLoginSuccess` | Successful browser logins and smoke invocation | Reset/lockout boundary matrix not run | PARTIAL — primary login path passed |
| `usp_BootstrapAdmin` | Smoke invocation against the already-bootstrapped isolated DB | Second administrator rejected with expected SQL error | PASS — duplicate-admin guard; clean-empty bootstrap path not re-run in Phase 3 |
| `usp_CreateUser` | Smoke; user/account setup journeys | Assigning Student role through generic user creation rejected | PASS — one invalid role case; broader duplicate matrix not run |
| `usp_SetUserStatus` | Smoke invocation | Missing-user/status-transition matrix not run | PARTIAL — invocation only |
| `usp_CreateStudentLogin` | Smoke and browser portal-account creation | Duplicate/link-conflict matrix not exhaustively tested | PARTIAL — primary browser path passed |
| `usp_SetStudentStatus` | Smoke and browser status change | Unknown status rejected; inactive-student auth denied | PASS — status and related authorization case |
| `usp_SetUserRole` | Smoke invocation; role-scoped accounts used in browser authorization UAT | Full disallowed-role/duplicate assignment matrix not run | PARTIAL — selected role behavior only |
| `usp_ChangePassword` | Smoke invocation | Wrong-current-password and length boundary combinations not enumerated here | PARTIAL — invocation only |
| `usp_UpdateStudent` | Smoke and browser profile edit with refreshed record assertion | Full duplicate-email/row-version conflict matrix not run | PARTIAL — primary browser path passed |
| `usp_CreateEmployee` | Smoke and browser employee creation | Duplicate employee identity matrix not run | PARTIAL — primary browser path passed |
| `usp_UpdateEmployeeAssignment` | Smoke and browser assignment update | Missing employee/dormitory/date boundary matrix not run | PARTIAL — primary browser path passed |
| `usp_SetEmployeeStatus` | Smoke and browser employee status change | Full invalid status/transition matrix not run | PARTIAL — primary browser path passed |
| `usp_CreateDormitory` | Smoke and browser dormitory creation | Duplicate name/boundary matrix not run | PARTIAL — primary browser path passed |
| `usp_CreateBuilding` | Smoke and browser building creation | Duplicate/missing parent matrix not run per procedure | PARTIAL — primary browser path passed |
| `usp_CreateFloor` | Smoke and browser floor creation | Duplicate-number/missing-parent matrix not run per procedure | PARTIAL — primary browser path passed |
| `usp_CreateRoom` | Smoke and browser room creation | Duplicate/capacity boundary matrix not run per procedure | PARTIAL — primary browser path passed |
| `usp_SetRoomOperationalState` | Smoke and housing UI operational state path | Invalid status rejected; occupied-room constraints checked by the housing workflow | PASS — primary state path and invalid value |
| `usp_SetBedState` | Smoke and browser bed-state management | Invalid status rejected; occupied-bed state change is prevented | PASS — primary state path and invalid value |
| `usp_SetSystemSetting` | Smoke and administration setting path | Zero-day leave limit rejected | PASS — one boundary/invalid setting case |

## Overall procedure result

**35/35 procedure names invoked.** Critical student placement, transfer, payment, leave review, and departure paths received SQL state assertions, browser assertions, invalid-path checks, or independent-connection concurrency coverage as shown above. This is a genuine smoke and critical-path pass, **not** completion of the prompt's full per-procedure matrix for missing records, duplicates, boundaries, every transition, and rollback. Those unrun combinations remain the largest academic verification gap; no unsupported “full coverage” claim is made.
