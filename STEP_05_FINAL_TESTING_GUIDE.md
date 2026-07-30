# Step 05 Final Testing Guide

This patch makes the TypeORM path and integration-test discovery match the Step 05 source tree. It
also adds a reusable PowerShell verification command.

## Install the patch

Extract `step-05-final-testing-runner.zip` into the NestJS project root. It adds the reusable
verifier without replacing existing application source files or the complete `package.json`.

In the VS Code PowerShell terminal:

```powershell
Set-Location "E:\reminder_hub\backend\reminder-platform-backend"
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-step-05-testing.ps1
npm install
npm run verify:local
```

The verifier:

1. Loads `.env` into the current child process without displaying credentials.
2. Uses a temporary process-only JWT secret when the `.env` value is missing or shorter than 32
   characters.
3. Refuses to run against `NODE_ENV=production`.
4. Refuses a remote database unless explicitly allowed.
5. Runs Prettier check, ESLint, build, 87 unit tests, and the 11 Step 05 tests.
6. Runs the five PostgreSQL tests inside a unique temporary schema and removes that schema.
7. Applies pending migrations to the local database configured in `.env`. It does not revert the
   application database.

Expected final message:

```text
All requested verification steps passed.
The PostgreSQL tests used an isolated temporary schema and removed it afterward.
```

Then start the application:

```powershell
npm run start:dev
```

## Useful variants

Run code checks without PostgreSQL:

```powershell
npm run verify:local -- -SkipDatabase
```

Run PostgreSQL tests but do not apply migrations to the application schema:

```powershell
npm run verify:local -- -SkipMigration
```

## Later environment update

No code change is needed when real credentials are ready. Update `.env`, stop the running Nest
process, then run:

```powershell
npm run verify:local
npm run start:dev
```

Never commit or share `.env`. Previously disclosed Google OAuth secrets and Gmail app passwords
must be rotated before real provider testing.
