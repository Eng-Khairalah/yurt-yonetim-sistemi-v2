[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$ApiPort = 5055,
    [ValidateRange(1024, 65535)]
    [int]$FrontendPort = 5173,
    [ValidatePattern('^processes(?:\.[A-Za-z0-9_-]+)?\.json$')]
    [string]$ProcessStateFile = 'processes.json',
    [string]$ApiExecutablePath,
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$apiProject = Join-Path $root 'backend/src/YYS.API/YYS.API.csproj'
if ([string]::IsNullOrWhiteSpace($ApiExecutablePath)) {
    $apiExe = Join-Path $root 'backend/src/YYS.API/bin/Release/net10.0/YYS.API.exe'
} else {
    if (-not $SkipBuild) { throw 'ApiExecutablePath can be used only with -SkipBuild.' }
    $apiExe = if ([System.IO.Path]::IsPathRooted($ApiExecutablePath)) { $ApiExecutablePath } else { Join-Path $root $ApiExecutablePath }
}
$viteEntry = Join-Path $root 'frontend/node_modules/vite/bin/vite.js'
$runDirectory = Join-Path $root '.yys-run'
$statePath = Join-Path $runDirectory $ProcessStateFile

foreach ($toolName in @('dotnet', 'node', 'npm')) {
    if (-not (Get-Command $toolName -ErrorAction SilentlyContinue)) {
        throw "Required tool '$toolName' is not installed or not on PATH. Install .NET 10 SDK and Node.js 22.12+ first."
    }
}
if (-not $env:ConnectionStrings__YYS) {
    throw "ConnectionStrings__YYS is required. Copy .env.example values into the current PowerShell session and select an initialized SQL Server database."
}
if (-not (Test-Path -LiteralPath $viteEntry)) {
    throw "Frontend dependencies are missing. Run 'npm ci' in '$root\frontend' first."
}
if (Test-Path -LiteralPath $statePath) {
    throw "A YYS process state file already exists at '$statePath'. Run scripts/stop.ps1 before starting another instance."
}
foreach ($port in @($ApiPort, $FrontendPort)) {
    if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
        throw "Port $port is already in use. Stop that service or choose another local environment before starting YYS."
    }
}

if (-not $env:ASPNETCORE_ENVIRONMENT) { $env:ASPNETCORE_ENVIRONMENT = 'Development' }
$apiUrl = "http://localhost:$ApiPort"
$frontendUrl = "http://localhost:$FrontendPort"
$env:ASPNETCORE_URLS = $apiUrl
$env:VITE_API_URL = $apiUrl
$env:AllowedOrigins__0 = $frontendUrl
$newBootstrapToken = $false
if (-not $env:YYS_BOOTSTRAP_TOKEN) {
    $env:YYS_BOOTSTRAP_TOKEN = [guid]::NewGuid().ToString('N')
    $newBootstrapToken = $true
}

New-Item -ItemType Directory -Path $runDirectory -Force | Out-Null
if ($SkipBuild) {
    Write-Host 'Build skipped as requested; using the existing Release API output.'
} else {
    Write-Host 'Building the YYS API in Release mode…'
    & dotnet build $apiProject --configuration Release --verbosity minimal
    if ($LASTEXITCODE -ne 0) { throw 'API build failed. Resolve the build error before starting the services.' }
}
if (-not (Test-Path -LiteralPath $apiExe)) { throw "API executable was not produced at '$apiExe'." }

$logSuffix = if ($ProcessStateFile -eq 'processes.json') { '' } else { '-' + [System.IO.Path]::GetFileNameWithoutExtension($ProcessStateFile).Replace('processes.', '') }
$apiLog = Join-Path $runDirectory "api$logSuffix.log"
$viteLog = Join-Path $runDirectory "frontend$logSuffix.log"
$apiErrorLog = Join-Path $runDirectory "api$logSuffix-error.log"
$frontendErrorLog = Join-Path $runDirectory "frontend$logSuffix-error.log"
$apiProcess = $null
$viteProcess = $null
try {
    $apiProcess = Start-Process -FilePath $apiExe -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput $apiLog -RedirectStandardError $apiErrorLog
    $viteProcess = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($viteEntry, '--host', '127.0.0.1', '--port', "$FrontendPort", '--strictPort', '--bypass-lock') -WorkingDirectory (Join-Path $root 'frontend') -PassThru -WindowStyle Hidden -RedirectStandardOutput $viteLog -RedirectStandardError $frontendErrorLog
    @{
        root = $root
        api = @{ processId = $apiProcess.Id; commandMarker = $apiExe }
        frontend = @{ processId = $viteProcess.Id; commandMarker = $viteEntry }
    } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $statePath -Encoding utf8

    $deadline = [DateTime]::UtcNow.AddSeconds(30)
    $ready = @{ api = $false; frontend = $false }
    while ([DateTime]::UtcNow -lt $deadline -and (-not $ready.api -or -not $ready.frontend)) {
        if (-not $ready.api) {
            try { $null = Invoke-WebRequest -Uri "$apiUrl/health/ready" -TimeoutSec 2; $ready.api = $true } catch { }
        }
        if (-not $ready.frontend) {
            try { $null = Invoke-WebRequest -Uri "http://127.0.0.1:$FrontendPort/" -TimeoutSec 2; $ready.frontend = $true } catch { }
        }
        if (-not $ready.api -or -not $ready.frontend) { Start-Sleep -Milliseconds 500 }
    }
    if (-not $ready.api -or -not $ready.frontend) {
        Get-Content -LiteralPath $apiLog, $viteLog -ErrorAction SilentlyContinue | Select-Object -Last 20 | Write-Host
        throw 'YYS API database readiness or frontend did not become ready within 30 seconds. Logs are in .yys-run; use scripts/stop.ps1 to stop any process started here.'
    }
    Write-Host 'YYS is ready:'
    Write-Host "  Frontend: $frontendUrl"
    Write-Host "  API:      $apiUrl"
    Write-Host "  Swagger:  $apiUrl/swagger"
    if ($newBootstrapToken) { Write-Host '  A Development-only setup token was generated in this PowerShell session. Read $env:YYS_BOOTSTRAP_TOKEN locally when required; the token is not printed or written to logs.' }
} catch {
    if ($null -ne $viteProcess -and -not $viteProcess.HasExited) { Stop-Process -Id $viteProcess.Id -Force -ErrorAction SilentlyContinue }
    if ($null -ne $apiProcess -and -not $apiProcess.HasExited) { Stop-Process -Id $apiProcess.Id -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $statePath) { Remove-Item -LiteralPath $statePath -Force }
    throw
}
