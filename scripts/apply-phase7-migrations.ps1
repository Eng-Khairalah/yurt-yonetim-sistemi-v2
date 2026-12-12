[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('YYS_QA', 'YYS_StressTest', 'YYS_Demo_Realistic')]
    [string]$DatabaseName,
    [string]$Server = 'lpc:localhost\SQLEXPRESS'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sqlcmd = Get-Command sqlcmd -ErrorAction Stop
$temporaryFiles = [System.Collections.Generic.List[string]]::new()
$encoding = [System.Text.UTF8Encoding]::new($false)

$existsQuery = "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.databases WHERE name=N'$DatabaseName';"
$existsOutput = & $sqlcmd.Source -S $Server -d master -E -C -b -h -1 -W -Q $existsQuery 2>&1
if ($LASTEXITCODE -ne 0) { throw "Could not query SQL Server '$Server'. $existsOutput" }
$existsLine = $existsOutput | Where-Object { "$($_)".Trim() -match '^\d+$' } | Select-Object -First 1
if ($null -eq $existsLine -or [int]$existsLine -ne 1) { throw "Approved Phase 7 database '$DatabaseName' does not exist on '$Server'." }

try {
    foreach ($relativePath in @(
        'database/migrations/20261213_01_student_date_of_birth.sql',
        'database/migrations/20261213_02_reporting_indexes.sql',
        'database/procedures/03_procedures.sql',
        'database/procedures/03b_extended_procedures.sql'
    )) {
        $sourcePath = Join-Path $root $relativePath
        $contents = [System.IO.File]::ReadAllText($sourcePath).Replace('YurtYonetimSistemi', $DatabaseName)
        $temporaryFile = New-TemporaryFile
        $temporaryFiles.Add($temporaryFile.FullName)
        [System.IO.File]::WriteAllText($temporaryFile.FullName, $contents, $encoding)
        & $sqlcmd.Source -S $Server -d $DatabaseName -E -C -b -i $temporaryFile.FullName
        if ($LASTEXITCODE -ne 0) { throw "Phase 7 migration step failed for '$relativePath' in '$DatabaseName'." }
    }

    $verifyQuery = "SET NOCOUNT ON; SELECT CASE WHEN COL_LENGTH(N'yys.Students',N'DateOfBirth') IS NOT NULL AND OBJECT_ID(N'yys.usp_RegisterStudent',N'P') IS NOT NULL AND OBJECT_ID(N'yys.usp_UpdateStudent',N'P') IS NOT NULL THEN 1 ELSE 0 END;"
    $verifyOutput = & $sqlcmd.Source -S $Server -d $DatabaseName -E -C -b -h -1 -W -Q $verifyQuery 2>&1
    if ($LASTEXITCODE -ne 0 -or -not ($verifyOutput | Where-Object { "$($_)".Trim() -eq '1' })) {
        throw "Phase 7 schema/procedure verification failed for '$DatabaseName'."
    }
    Write-Host "Phase 7 schema and student procedures are ready in '$DatabaseName'. Existing rows were left untouched."
}
finally {
    foreach ($temporaryFile in $temporaryFiles) {
        Remove-Item -LiteralPath $temporaryFile -Force -ErrorAction SilentlyContinue
    }
}
