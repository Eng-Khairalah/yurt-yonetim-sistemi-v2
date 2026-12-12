# GitHub Publication and Hosted CI Report

- **Checked:** 2026-12-12 (Europe/Istanbul)
- **Account:** Eng-Khairalah
- **Repository:** https://github.com/Eng-Khairalah/yurt-yonetim-sistemi-v2
- **Visibility/default branch:** Public / main

## Publication result

The audited YYS source and academic documentation were published to the new repository. The source commit verified by the successful hosted run is 01cf5cfa4faaee4d17684765bf64eff5580a5d65 (fix: enable SQL session options for CI).

The repository description is: “A modern full-stack dormitory management system built with React, ASP.NET Core, Dapper, and Microsoft SQL Server, featuring role-based access control, housing management, financial operations, and administrative analytics.”

Topics: react, typescript, aspnet-core, dotnet, sql-server, dapper, full-stack, dormitory-management, database-management, software-engineering.

## Hosted GitHub Actions

- Workflow: YYS CI
- Run: https://github.com/Eng-Khairalah/yurt-yonetim-sistemi-v2/actions/runs/48994108092
- Run ID: 48994108092
- Commit: 01cf5cfa4faaee4d17684765bf64eff5580a5d65
- Result: **SUCCESS**
- All steps passed: disposable SQL Server 2022 startup; SQL source initialization; SQL trigger and transaction scenarios; .NET tests; frontend dependency install, lint and unit tests; Playwright browser smoke; and Vite production build.

The workflow uses a disposable hosted SQL Server container. It does not connect to the owner's local instance or databases.

## CI issues found and fixed

1. Run 48900913457 failed before creating a job because the workflow referenced the job context at job-level env. The container ID was moved to the individual SQL steps' environments.
2. Run 48901606526 reached SQL initialization and reported that QUOTED_IDENTIFIER was off for a seed insert against a filtered index. SQL initialization, module-creation, trigger, and transaction scripts now explicitly set ANSI_NULLS ON and QUOTED_IDENTIFIER ON at batch boundaries.
3. Run 48994108092 passed all steps after those corrections.

## Secret and publication scope

The repository Actions secret named MSSQL_SA_PASSWORD is configured with a generated disposable CI value. The value is stored only in GitHub Actions Secrets; it was not printed, added to a file, or committed.

A staged-file audit checked 116 files before the workflow fixes and found no matches for the local Demo/UAT passwords or bootstrap tokens and no token patterns. The public repository excludes .yys-run, environment secrets, SQL Server data and backup files, the local submission directory, the original three-page university PDF, and the earlier UAT screenshot that displays test-user details. Current screenshots use the fictional Demo database. The complete local bundle and its Phase 2/3 evidence remain available under submission/.

No open-source license was selected. No production deployment was performed.