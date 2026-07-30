$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

if (-not (Test-Path -LiteralPath "package.json")) {
    throw "package.json was not found. Extract this patch into the NestJS project root."
}

if (-not (Test-Path -LiteralPath "scripts\verify-local.ps1")) {
    throw "scripts\verify-local.ps1 was not found. Extract the complete ZIP before installing."
}

$scriptAssignments = @(
    "scripts.test:integration=jest --runInBand --passWithNoTests --runTestsByPath test/integration/database/initial-migration.spec.ts",
    "scripts.test:all=jest --runInBand",
    "scripts.verify=npm run format:check && npm run lint && npm run build && npm run test:unit && npm run test:integration",
    "scripts.verify:local=powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-local.ps1",
    "scripts.typeorm=typeorm-ts-node-commonjs -d src/platform/database/data-source.ts"
)

foreach ($assignment in $scriptAssignments) {
    & npm pkg set $assignment

    if ($LASTEXITCODE -ne 0) {
        throw "npm could not update package script: $assignment"
    }
}

Write-Host "Step 05 testing commands installed successfully." -ForegroundColor Green
npm pkg get scripts.test:integration scripts.verify:local scripts.typeorm
