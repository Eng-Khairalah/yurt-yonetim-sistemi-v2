[CmdletBinding()]
param([string]$Server = 'lpc:.\SQLEXPRESS')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$seed = Join-Path $root 'database/seed/06_phase6_realistic.sql'
$sqlcmd = Get-Command sqlcmd -ErrorAction Stop
if (-not (Test-Path -LiteralPath $seed)) { throw "Seed file is missing: $seed" }

# The target database is fixed here to guard against accidentally seeding another YYS database.
& $sqlcmd.Source -S $Server -d YYS_Demo_Realistic -E -C -b -i $seed
if ($LASTEXITCODE -ne 0) { throw "Phase 6 seed failed for YYS_Demo_Realistic on '$Server'." }
Write-Host 'Phase 6 realistic seed finished on YYS_Demo_Realistic.'
