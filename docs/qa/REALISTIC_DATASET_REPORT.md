# Realistic demo dataset

**Target:** `YYS_Demo_Realistic`
**Seed version:** 1.0
**Seed:** [06_phase6_realistic.sql](../../database/seed/06_phase6_realistic.sql)
**Seed runner:** [seed-phase6-realistic.ps1](../../scripts/seed-phase6-realistic.ps1)

## Final counts

| Entity | Rows |
| --- | ---: |
| Dormitories | 2 |
| Buildings | 6 |
| Floors | 24 |
| Rooms | 144 |
| Beds | 576 |
| Students | 450 |
| Employees | 30 |
| Student fees | 5,410 |
| Payments and reversals | 3,238 |
| Leave requests | 300 |
| Access logs | 10,020 |
| Room transfers | 105 |
| Active placements | 330 |

## Distributions and invariants

- Students: 380 Active, 45 Departed, 25 Inactive.
- Employees: 25 Active, 3 OnLeave, 2 Inactive.
- Leave requests: 63 Pending, 62 Approved, 51 Rejected, 30 Cancelled, 94 Completed.
- Payment ledger: 3,228 payments and 10 linked reversals. Reversal rows preserve their original payment records.
- Every generated student has 12 monthly Phase 6 invoices. Starter rows retain their original monthly invoice and add the complementary 11 monthly invoices; 10 starter deposit fees account for the additional fee rows.
- Generated departing students have zero remaining balances before departure processing.
- The dataset has exactly one active placement per resident; no multiple-active-placement violations were found.
- Housing includes 2 maintenance rooms, 1 out-of-service room, 8 maintenance beds, and 8 out-of-service beds.
- The 10,000 generated access events alternate Entry/Exit per student; no consecutive same-event violations were found.
- Student and employee email addresses use `example.com`; phone values are null. The original starter placeholders in this isolated database were normalized before the Phase 6 seed marker check.

The seed is deterministic and guarded to `YYS_Demo_Realistic`. A second run reports that the seed already exists and does not duplicate rows. SQL constraint validation returned no violations.
