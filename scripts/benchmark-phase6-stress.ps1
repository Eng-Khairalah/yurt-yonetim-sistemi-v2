[CmdletBinding()]
param(
    [string]$BaseUrl = 'http://localhost:5057',
    [ValidateRange(5, 100)]
    [int]$SampleCount = 20,
    [string]$CredentialFile
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $CredentialFile) { $CredentialFile = Join-Path $root '.yys-run/phase6-stress-admin-private.json' }
if (-not (Test-Path -LiteralPath $CredentialFile)) { throw 'A local private stress-test credential file is required; no credential values are logged.' }
$credential = Get-Content -LiteralPath $CredentialFile -Raw | ConvertFrom-Json
$session = [Microsoft.PowerShell.Commands.WebRequestSession]::new()
$csrf = Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/csrf" -WebSession $session -TimeoutSec 15
$headers = @{ 'X-XSRF-TOKEN' = $csrf.token }
$loginBody = @{ userName = $credential.UserName; password = $credential.Password } | ConvertTo-Json -Compress
$null = Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/login" -Method Post -WebSession $session -Headers $headers -ContentType 'application/json' -Body $loginBody -TimeoutSec 15
$null = Invoke-RestMethod -Uri "$BaseUrl/api/v1/auth/csrf" -WebSession $session -TimeoutSec 15

$routes = @(
    @{ Name = 'dashboard'; Path = '/api/v1/dashboard' },
    @{ Name = 'students_page_100'; Path = '/api/v1/students?page=1&pageSize=100' },
    @{ Name = 'fees_page_100'; Path = '/api/v1/fees/balances?page=1&pageSize=100' },
    @{ Name = 'payments_page_100'; Path = '/api/v1/payments?page=1&pageSize=100' },
    @{ Name = 'access_logs_page_100'; Path = '/api/v1/access-logs?page=1&pageSize=100' },
    @{ Name = 'occupancy_report'; Path = '/api/v1/reports/occupancy' },
    @{ Name = 'financial_report_12_months'; Path = '/api/v1/reports/financial?from=2026-01-01&to=2026-12-31' }
)

$results = foreach ($route in $routes) {
    $uri = "$BaseUrl$($route.Path)"
    try {
        $null = Invoke-WebRequest -Uri $uri -WebSession $session -TimeoutSec 30
    } catch {
        throw "Warm-up request failed for $($route.Name); benchmark stopped without logging response data."
    }
    $times = [System.Collections.Generic.List[double]]::new()
    $failures = 0
    for ($sample = 1; $sample -le $SampleCount; $sample++) {
        $watch = [System.Diagnostics.Stopwatch]::StartNew()
        try {
            $response = Invoke-WebRequest -Uri $uri -WebSession $session -TimeoutSec 30
            $watch.Stop()
            if ([int]$response.StatusCode -ne 200) { $failures++; continue }
            $times.Add([Math]::Round($watch.Elapsed.TotalMilliseconds, 2))
        } catch {
            $watch.Stop()
            $failures++
        }
    }
    if ($times.Count -eq 0) { throw "All benchmark samples failed for $($route.Name)." }
    $sorted = @($times | Sort-Object)
    $p50 = [Math]::Max(0, [Math]::Ceiling($sorted.Count * 0.50) - 1)
    $p95 = [Math]::Max(0, [Math]::Ceiling($sorted.Count * 0.95) - 1)
    [pscustomobject]@{
        Endpoint = $route.Name
        Samples = $SampleCount
        Successes = $times.Count
        Failures = $failures
        P50Ms = $sorted[$p50]
        P95Ms = $sorted[$p95]
        MaxMs = $sorted[-1]
    }
}

$outPath = Join-Path $root '.yys-run/phase6-stress-api-metrics.csv'
$results | Export-Csv -LiteralPath $outPath -Encoding utf8
Write-Output 'Read-only API benchmark completed; only aggregate timings were written.'
$results | Format-Table -AutoSize
