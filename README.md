# Yurt Yönetim Sistemi (YYS)

A full-stack Turkish dormitory management system created for a university database and software engineering project. It combines a React and TypeScript application, a layered ASP.NET Core API, and a SQL Server data model with transactional procedures, audit triggers, and academic query examples.

[![YYS CI](https://github.com/Eng-Khairalah/yurt-yonetim-sistemi-v2/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Eng-Khairalah/yurt-yonetim-sistemi-v2/actions/workflows/ci.yml)

## Screenshots

The screenshots below are real captures from the fictional, database-backed `YYS_Demo` environment.

| Phase 5 light theme | Phase 5 dark theme |
|---|---|
| ![Current dashboard in light theme](docs/screenshots/demo/dashboard-light.png) | ![Current dashboard in dark theme](docs/screenshots/demo/dashboard-dark.png) |

![Current dashboard at a 390-pixel mobile viewport](docs/screenshots/demo/dashboard-mobile-390.png)

The current light, dark, and mobile captures use the fictional YYS_Demo database. An earlier UAT comparison capture is preserved in the local submission bundle but excluded from public source control because it contains test-user details.

## Features

- Cookie-based authentication, antiforgery protection, role authorization, login throttling, and a development-only first-administrator flow.
- Student records, linked student portal accounts, searchable student selection, profile/status management, and placement history.
- Dormitory, building, floor, room, bed, placement, and transfer management with paginated housing inventory.
- Fees, a payment ledger with reversal records, leave requests, entry/exit history, employees, and departures.
- Searchable, server-paginated operational tables with result counts, filters, and page-size controls.
- Grouped navigation, desktop icon-only sidebar, responsive mobile drawer, route-aware breadcrumbs, and a keyboard-accessible `Ctrl+K` command palette that searches permitted pages and student records.
- Six-month dashboard metrics derived from SQL data, occupancy and finance reports, CSV export, print-to-PDF, audit history, and configurable settings.
- Turkish date controls, Latin digits, `DD.MM.YYYY` display, 24-hour time, localized confirmation dialogs, and Turkish audit labels.
- Responsive navigation and workspace, persistent light/dark themes, accessible searchable student/bed selectors with visual bed cards, and contextual action feedback.

## Architecture

```mermaid
flowchart LR
  Browser[React 19 + TypeScript + Vite] -->|JSON, HTTP-only session cookie, CSRF header| API[ASP.NET Core API]
  API --> App[Application contracts]
  API --> Domain[Domain rules]
  API --> Infra[Dapper infrastructure]
  Infra -->|Parameterized SQL and procedures| DB[(SQL Server)]
  DB --> Tables[25 relational tables]
  DB --> Views[5 reporting views]
  DB --> Procs[Transactional stored procedures]
  DB --> Triggers[Audit and integrity triggers]
```

The API is separated into Domain, Application, Infrastructure, and API projects. SQL Server remains authoritative for relational constraints, financial ledger rules, locking, transactions, and audit history. Editable [architecture](docs/diagrams/architecture.mmd) and [ER diagram](docs/diagrams/erd.mmd) sources are included.

## Database design and academic work

The `yys` schema has 25 tables, 25 primary keys, 36 foreign keys, 18 `CHECK` constraints, 20 `UNIQUE` constraints, 31 defaults, 5 additional unique indexes, 35 installed stored procedures, 18 triggers, and 5 reporting views. The Turkish [academic report](docs/academic/ProjeRaporu.md) documents table keys, functional dependencies and the 3NF analysis. The [data dictionary](docs/database/data-dictionary.md) and [column dictionary](docs/database/column-data-dictionary.md) describe the relational model.

The repository includes 18 explained academic SQL query batches, procedure and trigger tests, transaction scenarios, fictional seed scripts, and requirement mapping to the university specification. The source course PDF is retained in the local submission bundle and is excluded from public source control.

## Technology

- **Frontend:** React 19, strict TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, and Lucide React.
- **Backend:** .NET 10 ASP.NET Core Web API, layered Domain/Application/Infrastructure/API projects, Dapper, and Microsoft.Data.SqlClient.
- **Database:** Microsoft SQL Server with versioned T-SQL schema, views, stored procedures, triggers, constraints, and transaction scenarios.
- **Verification:** xUnit, SQL integration tests, Vitest, React Testing Library, Playwright, ESLint, TypeScript, and GitHub Actions.

## Local development

Prerequisites: .NET 10 SDK, Node.js 22.12+ with npm, SQL Server 2019+ (Express is suitable), `sqlcmd`, and PowerShell.

The `YYS_Demo` database and its demonstration login are local review data; database files, runtime credentials, and the password are not part of this repository. To run the existing local demo on a Windows SQL Server Express instance:

```powershell
Set-Location E:\AAAA
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__YYS = 'Server=lpc:localhost\SQLEXPRESS;Database=YYS_Demo;Integrated Security=true;Encrypt=false;TrustServerCertificate=true'
$env:AllowedOrigins__0 = 'http://localhost:5173'
$env:VITE_API_URL = 'http://localhost:5055'
.\scripts\start.ps1 -ApiPort 5055 -FrontendPort 5173
```

Open the frontend at [http://localhost:5173](http://localhost:5173). The API is at [http://localhost:5055](http://localhost:5055); Swagger UI is at [http://localhost:5055/swagger](http://localhost:5055/swagger) in Development. Stop the processes managed by the startup script with:

```powershell
Set-Location E:\AAAA
.\scripts\stop.ps1
```

For a new local development database, pick a database name that does not already exist; the setup script refuses to overwrite an existing database:

```powershell
.\scripts\setup-database.ps1 -Server 'lpc:localhost\SQLEXPRESS' -DatabaseName YYS_Local_Dev
```

Set `ConnectionStrings__YYS` to that new database before starting the application. If it has no administrator, set a random Development-only `YYS_BOOTSTRAP_TOKEN` in the same PowerShell session before starting. The value is never written to the repository or startup log. Complete first-admin setup only over loopback in Development. Never use the demo database for destructive test fixtures.

The [`.env.example`](.env.example) file lists supported configuration names and safe local examples. Do not commit `.env` files, connection credentials, bootstrap tokens, or user passwords.

## Verification

Commands for local verification (configure `YYS_TEST_CONNECTION` to a disposable SQL database, not `YYS_Demo`, `YYS_Phase2_*`, or `YYS_Phase3_*`):

```powershell
$env:YYS_TEST_CONNECTION = 'Server=lpc:localhost\SQLEXPRESS;Database=YYS_Test;Integrated Security=true;Encrypt=false;TrustServerCertificate=true'
dotnet test backend/YYS.sln --configuration Release
Set-Location frontend
npm ci
npm run lint
npm test
npm run build
npm run e2e
```

Latest completed local results: .NET Release build succeeded; 4 unit and 8 SQL integration tests passed; frontend lint passed; 15 Vitest tests passed across 6 files; TypeScript and Vite production build passed; the SQL-backed browser workflow passed with 27 business interactions. Separate login/keyboard checks passed 2/2. Targeted Demo smoke verification confirmed database-backed dashboard counts, page and student command search, breadcrumbs, navigation collapse, theme switching, no page overflow at widths 360, 390, 768, 1024, 1440, and 1920 pixels, and no failed local requests. One transient uncaught page error in an earlier run did not reproduce in a focused replay; see the UAT findings. The hosted GitHub Actions workflow passed on source commit 01cf5cfa4faaee4d17684765bf64eff5580a5d65; see the [publication report](GITHUB_PUBLICATION_REPORT.md) for its run URL and earlier CI fixes.

The procedure smoke script calls all 35 installed procedures and asserts selected invalid inputs; it is not a complete distinct negative case for every procedure. The 16 audit triggers received multi-row I/U/D checks, and payment-ledger and historical-bed guards were verified. Transaction and concurrency scenarios passed. See the [acceptance report](FINAL_ACCEPTANCE_REPORT.md), [procedure matrix](docs/acceptance/procedure-verification-matrix.md), [trigger matrix](docs/acceptance/trigger-verification-matrix.md), and [academic traceability](docs/acceptance/academic-traceability.md) for evidence and limits.

## Academic submission and limitations

The local [submission bundle](submission/README.md) retains the university PDF, Phase 2/3 evidence, academic documents, scripts, code, and current Phase 5 screenshots. The public repository excludes the PDF, local database files, runtime secrets, and duplicate submission copy. See [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md) for the deliverables.

Known verification limits include exhaustive per-procedure missing/duplicate/boundary matrices, a full application-wide screen-reader audit, dynamic penetration testing, load testing, and production deployment. No production payment gateway is integrated. No open-source license has been selected.

## Author

**Khairalah Abdullah**
