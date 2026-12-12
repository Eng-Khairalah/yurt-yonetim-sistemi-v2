# YYS QA — Phases 6 and 7

This directory records the Phase 6 verification run for YYS, completed on 12 December 2026, and the Phase 7 UI/performance refinement completed on 13 December 2026 (Europe/Istanbul). The coursework brief used as the acceptance reference is [2026_2027_VTYS_Proje.pdf](../../2026_2027_VTYS_Proje.pdf).

## Isolated databases

| Database | Purpose | Seeded records |
| --- | --- | --- |
| `YYS_QA` | SQL integration tests and the CRUD, role, localization, and responsive browser journey | Starter data plus synthetic test transactions |
| `YYS_Demo_Realistic` | Human review of the realistic demo dataset | 450 students and realistic housing, fees, payments, leaves, access logs, and transfers |
| `YYS_StressTest` | High-volume API and browser checks | 5,000 students, 54,390 payments, 100,020 access logs |

The three Phase 6 databases are separate from `YYS_Demo`, Phase 2, and Phase 3 databases. The Phase 6 seed files have a fixed database guard and refuse to run against another database. They do not drop or replace a database.

## Seed and benchmark scripts

- [Realistic seed](../../database/seed/06_phase6_realistic.sql) and [runner](../../scripts/seed-phase6-realistic.ps1)
- [Stress seed](../../database/seed/07_phase6_stress.sql) and [runner](../../scripts/seed-phase6-stress.ps1)
- [Read-only API benchmark](../../scripts/benchmark-phase6-stress.ps1)

Initialize each target only when it does not already exist, using `scripts/setup-database.ps1`. The setup script refuses existing databases. Then run the appropriate seed runner. Both seed runners report an existing seed and make no duplicate rows when run again.

Example local commands:

```powershell
.\scripts\setup-database.ps1 -Server 'lpc:.\SQLEXPRESS' -DatabaseName YYS_Demo_Realistic
.\scripts\seed-phase6-realistic.ps1
.\scripts\setup-database.ps1 -Server 'lpc:.\SQLEXPRESS' -DatabaseName YYS_StressTest
.\scripts\seed-phase6-stress.ps1
```

The stress benchmark reads its administrator from `.yys-run/phase6-stress-admin-private.json`, writes aggregate results to the ignored `.yys-run` directory, and never prints credential fields or response bodies.

## Reports and evidence

- [Master report](QA_MASTER_REPORT.md)
- [Test case matrix](TEST_CASE_MATRIX.md)
- [Realistic dataset report](REALISTIC_DATASET_REPORT.md)
- [Stress dataset report](STRESS_DATASET_REPORT.md)
- [Performance report](PERFORMANCE_REPORT.md)
- [Bug register](BUG_REGISTER.md)
- [Browser evidence index](EVIDENCE_INDEX.md)
- [Phase 7 UI/UX report](PHASE7_UIUX_REPORT.md)
- [Phase 7 performance report](PHASE7_PERFORMANCE_REPORT.md)
- [Phase 7 regression matrix](PHASE7_REGRESSION_MATRIX.md)

Playwright evidence is stored in `docs/screenshots/phase6` and `docs/screenshots/phase7`. Test accounts and passwords remain in ignored `.yys-run` files and are not part of the repository.
