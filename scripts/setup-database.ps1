[CmdletBinding()]
param(
    [string]$Server = 'localhost',
    [ValidatePattern('^[A-Za-z_][A-Za-z0-9_]{0,127}$')]
    [string]$DatabaseName = 'YurtYonetimSistemi'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sqlcmd = Get-Command sqlcmd -ErrorAction Stop
$temporaryFiles = [System.Collections.Generic.List[string]]::new()
$encoding = [System.Text.UTF8Encoding]::new($false)

function Invoke-SqlFile([string]$File, [string]$TargetDatabase) {
    $arguments = @('-S', $Server, '-d', $TargetDatabase, '-E', '-C', '-b', '-i', $File)
    & $sqlcmd.Source @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "sqlcmd failed for $File with exit code $LASTEXITCODE. Database setup stopped; the target database was not dropped."
    }
}

try {
    $existsQuery = "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.databases WHERE name=N'$DatabaseName';"
    $existsOutput = & $sqlcmd.Source -S $Server -d master -E -C -b -h -1 -W -Q $existsQuery 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Could not query SQL Server '$Server'. Check the instance, Windows authentication, and SQL Server service. $existsOutput"
    }
    $existsLine = $existsOutput | Where-Object { "$($_)".Trim() -match '^\d+$' } | Select-Object -First 1
    if ($null -eq $existsLine) {
        throw "SQL Server '$Server' did not return a database-existence result."
    }
    if ([int]$existsLine -gt 0) {
        throw "Database '$DatabaseName' already exists on '$Server'. It was not modified. Choose a new DatabaseName for a clean verification database."
    }

    $files = @(
        'database/00_create_database.sql',
        'database/schema/01_schema.sql',
        'database/views/02_views.sql',
        'database/procedures/03_procedures.sql',
        'database/procedures/03b_extended_procedures.sql',
        'database/triggers/04_triggers.sql',
        'database/seed/05_seed.sql'
    )

    foreach ($relativeFile in $files) {
        $sourcePath = Join-Path $root $relativeFile
        $contents = [System.IO.File]::ReadAllText($sourcePath)
        if ($DatabaseName -ne 'YurtYonetimSistemi') {
            $contents = $contents.Replace('YurtYonetimSistemi', $DatabaseName)
        }

        $temporaryFile = New-TemporaryFile
        $temporaryFiles.Add($temporaryFile.FullName)
        [System.IO.File]::WriteAllText($temporaryFile.FullName, $contents, $encoding)
        $targetDatabase = if ($relativeFile -eq 'database/00_create_database.sql') { 'master' } else { $DatabaseName }
        Invoke-SqlFile $temporaryFile.FullName $targetDatabase
    }

    $verificationQuery = @"
SET NOCOUNT ON;
SELECT
  (SELECT COUNT(*) FROM sys.tables WHERE schema_id=SCHEMA_ID(N'yys')) AS TableCount,
  (SELECT COUNT(*) FROM sys.foreign_keys WHERE schema_id=SCHEMA_ID(N'yys')) AS ForeignKeyCount,
  (SELECT COUNT(*) FROM sys.check_constraints WHERE schema_id=SCHEMA_ID(N'yys')) AS CheckConstraintCount,
  (SELECT COUNT(*) FROM sys.default_constraints WHERE schema_id=SCHEMA_ID(N'yys')) AS DefaultConstraintCount,
  (SELECT COUNT(*) FROM sys.procedures WHERE schema_id=SCHEMA_ID(N'yys')) AS ProcedureCount,
  (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1 AND OBJECT_SCHEMA_NAME(parent_id)=N'yys') AS TriggerCount,
  (SELECT COUNT(*) FROM sys.views WHERE schema_id=SCHEMA_ID(N'yys')) AS ViewCount,
  (SELECT COUNT(*) FROM yys.Students) AS StudentCount;
"@
    & $sqlcmd.Source -S $Server -d $DatabaseName -E -C -b -Q $verificationQuery
    if ($LASTEXITCODE -ne 0) {
        throw "Database objects were created, but post-initialization verification failed for '$DatabaseName'. The database was not dropped."
    }
    Write-Host "Initialized and verified '$DatabaseName' on '$Server'."
}
finally {
    foreach ($temporaryFile in $temporaryFiles) {
        Remove-Item -LiteralPath $temporaryFile -Force -ErrorAction SilentlyContinue
    }
}


