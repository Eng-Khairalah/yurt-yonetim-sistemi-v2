# Phase 6 bug register

## Product defects

No functional product defects were confirmed in this pass. The SQL integrity checks, automated suites, browser workflows, and high-volume read checks passed.

## Test and environment findings

| ID | Finding | Resolution | Status |
| --- | --- | --- | --- |
| QA-01 | The student route link appeared in both the sidebar and breadcrumb, making a broad Playwright locator ambiguous. | Scope route navigation to `.sidebar`. | Resolved |
| QA-02 | The stress smoke expected an access-page heading that did not match the existing Turkish heading. | Update the test expectation to “Giriş ve çıkış kayıtları”. | Resolved |
| QA-03 | Vite prevented a dedicated test server from starting while another Vite process served the same project. | Add `--bypass-lock` for the dedicated server and use a separate port. | Resolved |
| QA-04 | A direct bootstrap request without the antiforgery cookie/header returned HTTP 400. | Fetch `/api/v1/auth/csrf`, preserve its cookie, and send `X-XSRF-TOKEN`. The app’s CSRF guard behaved as configured. | Resolved |
| QA-05 | The shared Release API binaries were locked by the pre-existing YYS API process, so a rebuild could not copy its dependencies. | Add opt-in `-SkipBuild` and `-ProcessStateFile` parameters; run the QA copy on separate ports and preserve the existing service state. | Resolved |

## Performance observation

Under the 28-request read burst, dashboard, fee-balance, and financial-report queries had higher maximum times than the sequential samples (up to 4.374 seconds). Every request completed successfully. No latency limit was defined; keep this as a follow-up measurement when a target workload or response-time threshold is available.
