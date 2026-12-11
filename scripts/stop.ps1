[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$statePath = Join-Path $root '.yys-run/processes.json'
if (-not (Test-Path -LiteralPath $statePath)) {
    Write-Host 'No YYS process state file found; no process was stopped.'
    return
}

$state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
foreach ($entry in @($state.api, $state.frontend)) {
    $processId = [int]$entry.processId
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$processId" -ErrorAction SilentlyContinue
    if ($null -eq $process) {
        Write-Host "Process $processId is already stopped."
        continue
    }
    $normalizedCommandLine = $process.CommandLine.Replace('\', '/')
    $normalizedMarker = $entry.commandMarker.Replace('\', '/')
    if ($normalizedCommandLine -notlike "*$normalizedMarker*") {
        Write-Warning "Skipping PID $processId because its command line no longer matches the YYS process marker."
        continue
    }
    Stop-Process -Id $processId -Force
    Write-Host "Stopped YYS process $processId."
}

Remove-Item -LiteralPath $statePath -Force
