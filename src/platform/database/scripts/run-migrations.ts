import type { Migration } from 'typeorm';

import AppDataSource from '../data-source';

export async function runPendingMigrations(): Promise<readonly Migration[]> {
  let initializedByScript = false;

  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      initializedByScript = true;
    }

    return await AppDataSource.runMigrations({ transaction: 'all' });
  } finally {
    if (initializedByScript && AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

function reportMigrationFailure(error: unknown): void {
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  process.stderr.write(`Migration execution failed (${errorName}).\n`);
  process.exitCode = 1;
}

if (require.main === module) {
  void runPendingMigrations().catch(reportMigrationFailure);
}
