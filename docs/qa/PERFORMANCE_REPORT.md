# Phase 6 performance report

**Date:** 12 December 2026
**Database:** `YYS_StressTest`
**Dataset:** 5,000 students, 59,350 fees, 54,390 payments, 100,020 access logs, 2,000 active placements.

## Sequential API samples

The API ran in the local Release build against SQL Server Express. A single local PowerShell client made one warm-up request and 20 measured requests per route. The table reports client-observed `Invoke-WebRequest` elapsed time in milliseconds; p50/p95 use nearest-rank ordering.

| Endpoint | Samples | Successful | Failed | p50 ms | p95 ms | Max ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Dashboard | 20 | 20 | 0 | 1,038.80 | 1,203.53 | 1,318.29 |
| Students page, 100 rows | 20 | 20 | 0 | 43.21 | 76.47 | 105.04 |
| Fee balances page, 100 rows | 20 | 20 | 0 | 920.63 | 1,107.16 | 1,176.01 |
| Payments page, 100 rows | 20 | 20 | 0 | 216.17 | 315.35 | 371.05 |
| Access logs page, 100 rows | 20 | 20 | 0 | 193.29 | 225.93 | 232.29 |
| Occupancy report | 20 | 20 | 0 | 33.18 | 78.82 | 82.48 |
| Financial report, 12 months | 20 | 20 | 0 | 157.86 | 200.49 | 202.72 |

## Concurrent browser read burst

The stress browser test sent four simultaneous copies of each of seven read routes (28 GET requests total). All responses were HTTP 200. The burst completed in 4,381 ms in the recorded run; per-request timings were measured around `fetch` plus response-body download.

| Endpoint | p50 ms | Max ms |
| --- | ---: | ---: |
| Dashboard | 2,536 | 4,374 |
| Students page | 89 | 207 |
| Fee balances | 2,129 | 4,117 |
| Payments page | 861 | 1,110 |
| Access logs page | 861 | 1,175 |
| Occupancy report | 126 | 244 |
| Financial report | 1,870 | 3,688 |

The 28-request burst had no failed responses, and the browser smoke returned no page errors or 5xx responses. The dashboard, fee-balance, and financial aggregate paths slowed under overlapping requests. No latency acceptance threshold was supplied, so this is recorded as a capacity observation rather than a failed test.

## Scope

These checks measure a local SQL Express instance and a small four-request-per-route burst. They are useful for comparing this dataset and these query paths, but they are not a sustained multi-user load test or a production SLA measurement. Re-run [benchmark-phase6-stress.ps1](../../scripts/benchmark-phase6-stress.ps1) after performance changes.
