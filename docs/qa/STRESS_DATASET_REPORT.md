# Stress dataset

**Target:** `YYS_StressTest`
**Seed version:** 1.0
**Seed:** [07_phase6_stress.sql](../../database/seed/07_phase6_stress.sql)
**Seed runner:** [seed-phase6-stress.ps1](../../scripts/seed-phase6-stress.ps1)

## Final counts

| Entity | Rows |
| --- | ---: |
| Students | 5,000 |
| Buildings | 20 |
| Floors | 80 |
| Rooms | 800 |
| Beds | 3,200 |
| Active placements | 2,000 |
| Student fees | 59,350 |
| Payments | 54,390 |
| Leave requests | 3,008 |
| Access logs | 100,020 |

The 4,940 generated students have 12 monthly invoices each, with 11 settled months, and 20 or 21 alternating access events each. Generated addresses use `example.invalid`; phone values are null. The starter contact placeholders in this isolated database were normalized to `example.com` and null phone values.

The 28-request API burst and browser smoke were read-only. No page errors or 5xx responses occurred. The seed runner is fixed to this database, checks the starter baseline, runs its writes in a transaction, and makes no duplicate rows when rerun.
