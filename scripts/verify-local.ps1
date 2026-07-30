[CmdletBinding()]
param(
    [switch]$SkipDatabase,
    [switch]$SkipMigration,
    [switch]$AllowRemoteDatabase
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Invoke-NpmCommand {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Label,

        [Parameter(Mandatory = $true)]
        [string[]]$Arguments
    )

    Write-Host ""
    Write-Host "==> $Label" -ForegroundColor Cyan
    & npm @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE."
    }
}

function Import-DotEnv {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Path
    )

    foreach ($rawLine in Get-Content -LiteralPath $Path) {
        $line = $rawLine.Trim()

        if ($line.Length -eq 0 -or $line.StartsWith("#")) {
            continue
        }

        $parts = $line -split "=", 2
        if ($parts.Count -ne 2) {
            continue
        }

        $name = $parts[0].Trim()
        $value = $parts[1].Trim()

        if (
            $value.Length -ge 2 -and
            (
                ($value.StartsWith('"') -and $value.EndsWith('"')) -or
                ($value.StartsWith("'") -and $value.EndsWith("'"))
            )
        ) {
            $value = $value.Substring(1, $value.Length - 2)
        }

        [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
}

function Get-RequiredProcessVariable {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Name
    )

    $value = [Environment]::GetEnvironmentVariable($Name, "Process")
    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "$Name is missing from .env."
    }

    return $value
}

function New-TemporaryJwtSecret {
    $bytes = New-Object byte[] 48
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()

    try {
        $generator.GetBytes($bytes)
        return [Convert]::ToBase64String($bytes)
    }
    finally {
        $generator.Dispose()
    }
}

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$envFile = Join-Path $projectRoot ".env"
if (-not (Test-Path -LiteralPath $envFile)) {
    Copy-Item -LiteralPath (Join-Path $projectRoot ".env.example") -Destination $envFile
    Write-Host "Created .env from .env.example." -ForegroundColor Yellow
}

Import-DotEnv -Path $envFile

if ($env:NODE_ENV -eq "production") {
    throw "Local verification refuses to run with NODE_ENV=production."
}

$jwtSecret = [Environment]::GetEnvironmentVariable("JWT_SECRET", "Process")
if ([string]::IsNullOrWhiteSpace($jwtSecret) -or $jwtSecret.Length -lt 32) {
    $env:JWT_SECRET = New-TemporaryJwtSecret
    Write-Host "Using a process-only JWT secret because .env does not contain a valid development value." -ForegroundColor Yellow
}

if ($SkipDatabase) {
    Remove-Item Env:TEST_DATABASE_URL -ErrorAction SilentlyContinue
}
else {
    $databaseHost = Get-RequiredProcessVariable -Name "DATABASE_HOST"
    $databasePort = Get-RequiredProcessVariable -Name "DATABASE_PORT"
    $databaseName = Get-RequiredProcessVariable -Name "DATABASE_NAME"
    $databaseUser = Get-RequiredProcessVariable -Name "DATABASE_USER"
    $databasePassword = Get-RequiredProcessVariable -Name "DATABASE_PASSWORD"

    $localHosts = @("localhost", "127.0.0.1", "::1")
    if (-not $AllowRemoteDatabase -and $databaseHost -notin $localHosts) {
        throw "DATABASE_HOST is remote. Use -AllowRemoteDatabase only for an explicitly approved test database."
    }

    $connection = Test-NetConnection -ComputerName $databaseHost -Port ([int]$databasePort) `
        -WarningAction SilentlyContinue
    if (-not $connection.TcpTestSucceeded) {
        throw "PostgreSQL is not reachable at ${databaseHost}:${databasePort}."
    }

    $encodedUser = [Uri]::EscapeDataString($databaseUser)
    $encodedPassword = [Uri]::EscapeDataString($databasePassword)
    $encodedDatabase = [Uri]::EscapeDataString($databaseName)
    $env:TEST_DATABASE_URL = "postgresql://${encodedUser}:${encodedPassword}@${databaseHost}:${databasePort}/${encodedDatabase}"
}

Invoke-NpmCommand -Label "Formatting check" -Arguments @("run", "format:check")
Invoke-NpmCommand -Label "Lint" -Arguments @("run", "lint")
Invoke-NpmCommand -Label "Build" -Arguments @("run", "build")
Invoke-NpmCommand -Label "Unit tests" -Arguments @("run", "test:unit")
Invoke-NpmCommand -Label "Integration tests" -Arguments @("run", "test:integration")

if (-not $SkipDatabase -and -not $SkipMigration) {
    Invoke-NpmCommand -Label "Apply pending migrations" -Arguments @("run", "migration:run")
}

Write-Host ""
Write-Host "All requested verification steps passed." -ForegroundColor Green
if ($SkipDatabase) {
    Write-Host "Database integration tests were skipped by request." -ForegroundColor Yellow
}
else {
    Write-Host "The PostgreSQL tests used an isolated temporary schema and removed it afterward."
}
