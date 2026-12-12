[CmdletBinding()]
param([string]$Server = 'lpc:.\SQLEXPRESS')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$seed = Join-Path $root 'database/seed/07_phase6_stress.sql'
$sqlcmd = Get-Command sqlcmd -ErrorAction Stop
if (-not (Test-Path -LiteralPath $seed)) { throw "Seed file is missing: $seed" }
& $sqlcmd.Source -S $Server -d YYS_StressTest -E -C -b -i $seed
if ($LASTEXITCODE -ne 0) { throw "Phase 6 stress seed failed for YYS_StressTest on '$Server'." }
Write-Host 'Phase 6 stress seed finished on YYS_StressTest.'
