[CmdletBinding()]
param(
    [string]$SqlConnectionString = $env:YYS_TEST_CONNECTION
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $root 'frontend'
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) { throw '.NET 10 SDK is required.' }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'Node.js and npm are required.' }
if (-not $SqlConnectionString) { throw 'Set YYS_TEST_CONNECTION to a separate, initialized disposable SQL Server database. SQL tests will not silently skip.' }
if (-not (Test-Path -LiteralPath (Join-Path $frontend 'node_modules'))) { throw "Frontend dependencies are missing. Run 'npm ci' in '$frontend' first." }

$env:YYS_TEST_CONNECTION = $SqlConnectionString
Write-Host 'Running .NET unit and SQL Server integration tests…'
& dotnet test (Join-Path $root 'backend/YYS.sln') --configuration Release --verbosity minimal
if ($LASTEXITCODE -ne 0) { throw 'The .NET or SQL Server test suite failed.' }

Push-Location $frontend
try {
    foreach ($scriptName in @('lint', 'test', 'build', 'e2e')) {
        Write-Host "Running frontend $scriptName…"
        & npm run $scriptName
        if ($LASTEXITCODE -ne 0) { throw "Frontend $scriptName failed." }
    }
} finally {
    Pop-Location
}

Write-Host 'All configured local checks completed successfully.'
