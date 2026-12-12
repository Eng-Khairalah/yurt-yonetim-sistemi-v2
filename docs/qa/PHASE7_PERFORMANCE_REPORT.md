# Phase 7 performance report

- **Date:** 13 December 2026 (Europe/Istanbul)
- **Database:** `YYS_StressTest` on local SQL Server Express
- **Dataset:** 5,000 students, 59,350 fees, 54,390 payments, 100,020 access logs, and 2,010 placements.

These measurements are local comparison evidence, not production SLAs. Baseline numbers are from [Phase 6](PERFORMANCE_REPORT.md). Each sequential run used one warm-up request and 20 measured requests per route with the same route parameters and dataset. Percentiles use nearest-rank ordering.

## Sequential API results

All 140 Phase 7 requests returned HTTP 200; no route had a failed sample.

| Endpoint | Phase 6 p50 / p95 / max ms | Phase 7 p50 / p95 / max ms | p95 change |
| --- | ---: | ---: | ---: |
| Dashboard | 1,038.80 / 1,203.53 / 1,318.29 | 654.94 / 702.50 / 766.77 | 41.6% faster |
| Students, 100 rows | 43.21 / 76.47 / 105.04 | 9.54 / 11.67 / 28.10 | 84.7% faster |
| Fee balances, 100 rows | 920.63 / 1,107.16 / 1,176.01 | 760.70 / 852.18 / 973.14 | 23.0% faster |
| Payments, 100 rows | 216.17 / 315.35 / 371.05 | 95.86 / 114.07 / 151.76 | 63.8% faster |
| Access logs, 100 rows | 193.29 / 225.93 / 232.29 | 175.03 / 208.87 / 210.18 | 7.6% faster |
| Occupancy report | 33.18 / 78.82 / 82.48 | 26.76 / 44.23 / 48.33 | 43.9% faster |
| Financial report, 12 months | 157.86 / 200.49 / 202.72 | 66.02 / 78.44 / 109.15 | 60.9% faster |

The dashboard p95 goal was below 700 ms; the measured 702.50 ms missed it by 2.50 ms. The fee-balance p95 goal was below 500 ms; 852.18 ms remains 352.18 ms above it. Neither target is reported as achieved.

## Concurrent read burst

The same browser workload issued four concurrent copies of each of seven GET routes (28 requests). It completed in 3,792 ms, with 28/28 HTTP 200 responses, zero page errors, and zero 5xx responses.

| Endpoint | Phase 6 p50 / max ms | Phase 7 p50 / max ms | Max change |
| --- | ---: | ---: | ---: |
| Dashboard | 2,536 / 4,374 | 2,324 / 3,779 | 13.6% faster |
| Students page | 89 / 207 | 178 / 276 | 33.3% slower |
| Fee balances | 2,129 / 4,117 | 2,119 / 3,781 | 8.2% faster |
| Payments page | 861 / 1,110 | 933 / 982 | 11.5% faster |
| Access logs | 861 / 1,175 | 935 / 1,325 | 12.8% slower |
| Occupancy report | 126 / 244 | 269 / 381 | 56.1% slower |
| Financial report | 1,870 / 3,688 | 283 / 418 | 88.7% faster |

Only the financial aggregate route exceeded the suggested 40% concurrent maximum-latency reduction. Dashboard and fee-balance contention improved but did not reach that threshold; several non-aggregate routes varied upward in this small burst.

## SQL evidence and changes

- Added `IX_Payments_PaidAtUtc (PaidAtUtc) INCLUDE (StudentFeeId, PaymentKind, Amount)` for date-range payment aggregates.
- Added `IX_AccessLogs_Recent (OccurredAtUtc DESC) INCLUDE (StudentId, EventType)` for recent dashboard movement reads.
- The dashboard monthly revenue query now aggregates `Payments` directly over a sargable date range instead of reading the multi-join view. On the captured plan, monthly-payment logical reads fell from 2,244 to 1,038; the recent-movement access-log read fell from 1,324 pages to 3. Dashboard SQL batch elapsed time fell from about 1,323 ms to about 875 ms. The KPI query's captured CPU/elapsed time fell from 906/985 ms to 656/671 ms.
- The no-dormitory financial report branch now aggregates `Payments` directly over the requested period; dormitory-filtered behavior remains on its prior path. The old aggregate joined `Payments`, `StudentFees`, and placement/housing tables and used 1,228 combined logical reads in the captured plan. The optimized branch used 374 payment logical reads, 47 ms CPU, and 56 ms elapsed time. Old and new daily results matched for all 13 days, with net collected `244,634,450.00` and 54,390 receipts.
- Fee balances still require exact unpaid-balance filtering before pagination. The captured count/page queries scan `StudentFees` and consult `Payments`; no safe index/query alternative met the target. A window aggregate caused 173,921 worktable reads and roughly 2,082 ms elapsed; full temporary balance materialization used about 1,406 ms CPU and 4,683 temp/table reads; a candidate `StudentFees` index increased measured CPU and was removed. The query was left exact and uncached, without `NOLOCK` or stale balances.

## Limitations

The baseline and Phase 7 runs used the same local machine, SQL Express instance, database size, sample count, request parameters, and four-per-route burst. They were separate runs, so CPU contention and cache state can affect small differences. This was not a sustained multi-user test. The dashboard absolute target and fee-balance absolute target remain open; the fee-balance path is still the primary optimization opportunity.
