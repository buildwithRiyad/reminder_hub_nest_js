import 'reflect-metadata';

import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager, type QueryRunner } from 'typeorm';

import { InitialSchema1710000000000 } from '../../../src/database/migrations/1710000000000-initial-schema';
import {
  DATABASE_ENTITIES,
  DATABASE_MIGRATIONS,
  createDataSourceOptions,
} from '../../../src/platform/database/data-source';
import { TransactionRunnerService } from '../../../src/platform/database/transaction-runner.service';

interface NameRow {
  name: string;
}

interface IdRow {
  id: string;
}

interface CountRow {
  count: string;
}

interface ForeignKeyRow {
  tableName: string;
  deleteRule: string;
}

const EXPECTED_TABLES = [
  'events',
  'gmail_connections',
  'notification_logs',
  'notifications',
  'recurring_rules',
  'reminder_patterns',
  'reminder_rules',
  'scheduled_messages',
  'users',
] as const;

const EXPECTED_ENUMS = [
  'delivery_provider_enum',
  'email_sender_mode_enum',
  'event_status_enum',
  'gmail_connection_status_enum',
  'notification_channel_enum',
  'notification_log_status_enum',
  'notification_occurrence_type_enum',
  'notification_status_enum',
  'recurrence_frequency_enum',
  'reminder_type_enum',
  'reminder_unit_enum',
  'scheduled_message_status_enum',
] as const;

const USER_OWNED_TABLES = [
  'events',
  'gmail_connections',
  'notifications',
  'reminder_patterns',
  'scheduled_messages',
] as const;

const BASE_ENVIRONMENT: Record<string, unknown> = {
  NODE_ENV: 'test',
  DATABASE_HOST: '127.0.0.1',
  DATABASE_PORT: '5432',
  DATABASE_NAME: 'reminder_platform_test',
  DATABASE_USER: 'reminder_test',
  DATABASE_PASSWORD: 'integration-test-password',
  DATABASE_SSL: 'false',
  DATABASE_POOL_MIN: '1',
  DATABASE_POOL_MAX: '7',
  DATABASE_CONNECTION_TIMEOUT_MS: '4321',
};

async function queryRows<T>(
  dataSource: DataSource,
  sql: string,
  parameters: unknown[] = [],
): Promise<T[]> {
  return dataSource.query<T[]>(sql, parameters);
}

function requireFirstRow<T>(rows: readonly T[]): T {
  const first = rows[0];

  if (first === undefined) {
    throw new Error('Expected the database query to return a row');
  }

  return first;
}

describe('Reminder database infrastructure', () => {
  it('builds validated PostgreSQL options with SSL disabled and bounded pool settings', () => {
    const options = createDataSourceOptions(BASE_ENVIRONMENT);

    expect(options.type).toBe('postgres');
    expect(options.synchronize).toBe(false);
    expect(options.ssl).toBe(false);
    expect(options.connectTimeoutMS).toBe(4321);
    expect(options.extra).toEqual({
      min: 1,
      max: 7,
      connectionTimeoutMillis: 4321,
    });
    expect(options.entities).toEqual(DATABASE_ENTITIES);
    expect(options.migrations).toEqual(DATABASE_MIGRATIONS);
    expect(options.migrationsTransactionMode).toBe('all');
  });

  it('enables certificate-verifying SSL only when requested by the environment', () => {
    const options = createDataSourceOptions({
      ...BASE_ENVIRONMENT,
      DATABASE_SSL: 'true',
    });

    expect(options.ssl).toEqual({ rejectUnauthorized: true });
  });

  it('rejects invalid pool relationships before a connection is attempted', () => {
    expect(() =>
      createDataSourceOptions({
        ...BASE_ENVIRONMENT,
        DATABASE_POOL_MIN: '8',
        DATABASE_POOL_MAX: '7',
      }),
    ).toThrow('DATABASE_POOL_MIN');
  });

  it('defines a complete reversible schema in dependency-safe order', async () => {
    const query = jest.fn((statement: string): Promise<void> => {
      expect(statement.length).toBeGreaterThan(0);
      return Promise.resolve();
    });
    const queryRunner = { query } as unknown as QueryRunner;
    const migration = new InitialSchema1710000000000();

    await migration.up(queryRunner);

    const upStatements = query.mock.calls.map(([statement]) => statement);
    expect(upStatements[0]).toContain('CREATE EXTENSION');
    expect(
      upStatements.filter((statement) => statement.startsWith('CREATE TYPE')),
    ).toHaveLength(EXPECTED_ENUMS.length);
    expect(
      upStatements.filter((statement) => statement.startsWith('CREATE TABLE')),
    ).toHaveLength(EXPECTED_TABLES.length);
    expect(
      upStatements.filter((statement) => statement.startsWith('ALTER TABLE')),
    ).toHaveLength(11);
    expect(upStatements.join('\n')).toContain('ON DELETE CASCADE');
    expect(upStatements.join('\n')).toContain('CREATE UNIQUE INDEX');
    expect(upStatements.join('\n')).toContain(
      'WHERE "claim_token" IS NOT NULL',
    );

    query.mockClear();
    await migration.down(queryRunner);

    const downStatements = query.mock.calls.map(([statement]) => statement);
    expect(
      downStatements.filter((statement) => statement.startsWith('DROP TABLE')),
    ).toHaveLength(EXPECTED_TABLES.length);
    expect(
      downStatements.filter((statement) => statement.startsWith('DROP TYPE')),
    ).toHaveLength(EXPECTED_ENUMS.length);
    expect(downStatements[0]).toContain('"notification_logs"');
    expect(downStatements.at(-1)).toContain('"email_sender_mode_enum"');
  });

  it('passes the transaction-owned EntityManager to successful callbacks', async () => {
    const entityManager = {} as EntityManager;
    const transaction = jest.fn(
      async (
        work: (manager: EntityManager) => Promise<string>,
      ): Promise<string> => work(entityManager),
    );
    const dataSource = { transaction } as unknown as DataSource;
    const runner = new TransactionRunnerService(dataSource);
    const work = jest.fn((manager: EntityManager): Promise<string> => {
      expect(manager).toBe(entityManager);
      return Promise.resolve('committed');
    });

    await expect(runner.run(work)).resolves.toBe('committed');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('propagates callback failures through the transaction boundary', async () => {
    const entityManager = {} as EntityManager;
    const transaction = jest.fn(
      async (
        work: (manager: EntityManager) => Promise<never>,
      ): Promise<never> => work(entityManager),
    );
    const dataSource = { transaction } as unknown as DataSource;
    const runner = new TransactionRunnerService(dataSource);
    const failure = new Error('transaction-work-failed');

    await expect(runner.run(() => Promise.reject(failure))).rejects.toBe(
      failure,
    );
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
const describeWithPostgres =
  testDatabaseUrl === undefined ? describe.skip : describe;

describeWithPostgres(
  'InitialSchema1710000000000 PostgreSQL integration',
  () => {
    jest.setTimeout(30_000);

    const schemaName = `step_05_${randomUUID().replaceAll('-', '')}`;
    let bootstrapDataSource: DataSource | undefined;
    let migrationDataSource: DataSource | undefined;

    function requireMigrationDataSource(): DataSource {
      if (migrationDataSource === undefined) {
        throw new Error('Migration test data source is not initialized');
      }

      return migrationDataSource;
    }

    beforeAll(async () => {
      if (testDatabaseUrl === undefined) {
        throw new Error(
          'TEST_DATABASE_URL is required for PostgreSQL integration tests',
        );
      }

      bootstrapDataSource = new DataSource({
        type: 'postgres',
        url: testDatabaseUrl,
        synchronize: false,
        logging: false,
      });
      await bootstrapDataSource.initialize();
      await bootstrapDataSource.query(`CREATE SCHEMA "${schemaName}"`);

      migrationDataSource = new DataSource({
        type: 'postgres',
        url: testDatabaseUrl,
        schema: schemaName,
        entities: DATABASE_ENTITIES,
        migrations: [InitialSchema1710000000000],
        migrationsTableName: 'typeorm_migrations',
        migrationsTransactionMode: 'all',
        synchronize: false,
        logging: false,
        extra: {
          options: `-c search_path=${schemaName},public`,
        },
      });
      await migrationDataSource.initialize();
      await migrationDataSource.runMigrations({ transaction: 'all' });
    });

    afterAll(async () => {
      if (migrationDataSource?.isInitialized === true) {
        await migrationDataSource.destroy();
      }

      if (bootstrapDataSource?.isInitialized === true) {
        await bootstrapDataSource.query(
          `DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`,
        );
        await bootstrapDataSource.destroy();
      }
    });

    it('creates every entity table and PostgreSQL enum from a clean schema', async () => {
      const dataSource = requireMigrationDataSource();
      const tableRows = await queryRows<NameRow>(
        dataSource,
        `SELECT table_name AS "name"
       FROM information_schema.tables
       WHERE table_schema = $1
         AND table_name = ANY($2::text[])
       ORDER BY table_name`,
        [schemaName, EXPECTED_TABLES],
      );
      const enumRows = await queryRows<NameRow>(
        dataSource,
        `SELECT t.typname AS "name"
       FROM pg_catalog.pg_type t
       INNER JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = $1
         AND t.typtype = 'e'
         AND t.typname = ANY($2::text[])
       ORDER BY t.typname`,
        [schemaName, EXPECTED_ENUMS],
      );

      expect(tableRows.map(({ name }) => name)).toEqual(EXPECTED_TABLES);
      expect(enumRows.map(({ name }) => name)).toEqual(EXPECTED_ENUMS);
      await expect(dataSource.showMigrations()).resolves.toBe(false);
    });

    it('enforces user ownership foreign keys and cascading account deletion', async () => {
      const dataSource = requireMigrationDataSource();
      const foreignKeys = await queryRows<ForeignKeyRow>(
        dataSource,
        `SELECT tc.table_name AS "tableName", rc.delete_rule AS "deleteRule"
       FROM information_schema.table_constraints tc
       INNER JOIN information_schema.key_column_usage kcu
         ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
       INNER JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_schema = tc.constraint_schema
        AND ccu.constraint_name = tc.constraint_name
       INNER JOIN information_schema.referential_constraints rc
         ON rc.constraint_schema = tc.constraint_schema
        AND rc.constraint_name = tc.constraint_name
       WHERE tc.constraint_schema = $1
         AND tc.constraint_type = 'FOREIGN KEY'
         AND kcu.column_name = 'user_id'
         AND ccu.table_name = 'users'
       ORDER BY tc.table_name`,
        [schemaName],
      );

      expect(foreignKeys.map(({ tableName }) => tableName)).toEqual(
        USER_OWNED_TABLES,
      );
      expect(
        foreignKeys.every(({ deleteRule }) => deleteRule === 'CASCADE'),
      ).toBe(true);

      await expect(
        dataSource.query(
          `INSERT INTO "events"
          ("user_id", "title", "event_date", "timezone", "category")
         VALUES ($1, 'Foreign event', '2030-01-01', 'UTC', 'TEST')`,
          [randomUUID()],
        ),
      ).rejects.toMatchObject({ code: '23503' });

      const user = requireFirstRow(
        await queryRows<IdRow>(
          dataSource,
          `INSERT INTO "users" ("google_id", "name", "email")
         VALUES ($1, 'Cascade User', $2)
         RETURNING "id"`,
          [`cascade-${randomUUID()}`, `cascade-${randomUUID()}@example.com`],
        ),
      );
      await dataSource.query(
        `INSERT INTO "scheduled_messages"
        ("user_id", "channel", "recipient", "message", "scheduled_at")
       VALUES ($1, 'EMAIL', 'recipient@example.com', 'Message', '2030-01-01T00:00:00Z')`,
        [user.id],
      );
      await dataSource.query(`DELETE FROM "users" WHERE "id" = $1`, [user.id]);
      const remainingMessages = requireFirstRow(
        await queryRows<CountRow>(
          dataSource,
          `SELECT count(*)::text AS "count"
         FROM "scheduled_messages"
         WHERE "user_id" = $1`,
          [user.id],
        ),
      );

      expect(remainingMessages.count).toBe('0');
    });

    it('rejects invalid checks and duplicate partial-index values', async () => {
      const dataSource = requireMigrationDataSource();
      const user = requireFirstRow(
        await queryRows<IdRow>(
          dataSource,
          `INSERT INTO "users" ("google_id", "name", "email", "telegram_chat_id")
         VALUES ($1, 'Constraint User', $2, $3)
         RETURNING "id"`,
          [
            `constraint-${randomUUID()}`,
            `constraint-${randomUUID()}@example.com`,
            `chat-${randomUUID()}`,
          ],
        ),
      );
      const event = requireFirstRow(
        await queryRows<IdRow>(
          dataSource,
          `INSERT INTO "events"
          ("user_id", "title", "event_date", "timezone", "category", "is_recurring")
         VALUES ($1, 'Constraint Event', '2030-02-01', 'UTC', 'TEST', true)
         RETURNING "id"`,
          [user.id],
        ),
      );

      await expect(
        dataSource.query(
          `INSERT INTO "recurring_rules"
          ("event_id", "frequency", "interval", "start_date")
         VALUES ($1, 'DAILY', 0, '2030-02-01')`,
          [event.id],
        ),
      ).rejects.toMatchObject({ code: '23514' });

      await expect(
        dataSource.query(
          `INSERT INTO "notifications"
          (
            "user_id",
            "event_id",
            "occurrence_date",
            "channel",
            "scheduled_at",
            "claim_token"
          )
         VALUES ($1, $2, '2030-02-01', 'EMAIL', '2030-02-01T00:00:00Z', $3)`,
          [user.id, event.id, randomUUID()],
        ),
      ).rejects.toMatchObject({ code: '23514' });

      await expect(
        dataSource.query(
          `INSERT INTO "users" ("google_id", "name", "email", "telegram_chat_id")
         SELECT $1, 'Duplicate Chat User', $2, "telegram_chat_id"
         FROM "users"
         WHERE "id" = $3`,
          [
            `duplicate-${randomUUID()}`,
            `duplicate-${randomUUID()}@example.com`,
            user.id,
          ],
        ),
      ).rejects.toMatchObject({ code: '23505' });
    });

    it('rolls back every write when transactional work fails', async () => {
      const dataSource = requireMigrationDataSource();
      const runner = new TransactionRunnerService(dataSource);
      const googleId = `rollback-${randomUUID()}`;

      await expect(
        runner.run(async (entityManager) => {
          await entityManager.query(
            `INSERT INTO "users" ("google_id", "name", "email")
           VALUES ($1, 'Rollback User', $2)`,
            [googleId, `${googleId}@example.com`],
          );
          throw new Error('force-rollback');
        }),
      ).rejects.toThrow('force-rollback');

      const rows = await queryRows<CountRow>(
        dataSource,
        `SELECT count(*)::text AS "count" FROM "users" WHERE "google_id" = $1`,
        [googleId],
      );

      expect(requireFirstRow(rows).count).toBe('0');
    });

    it('reverts the application schema and reapplies it cleanly', async () => {
      const dataSource = requireMigrationDataSource();

      await dataSource.undoLastMigration({ transaction: 'all' });

      const tablesAfterDown = await queryRows<NameRow>(
        dataSource,
        `SELECT table_name AS "name"
       FROM information_schema.tables
       WHERE table_schema = $1
         AND table_name = ANY($2::text[])`,
        [schemaName, EXPECTED_TABLES],
      );
      const enumsAfterDown = await queryRows<NameRow>(
        dataSource,
        `SELECT t.typname AS "name"
       FROM pg_catalog.pg_type t
       INNER JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = $1
         AND t.typtype = 'e'
         AND t.typname = ANY($2::text[])`,
        [schemaName, EXPECTED_ENUMS],
      );

      expect(tablesAfterDown).toEqual([]);
      expect(enumsAfterDown).toEqual([]);

      const migrations = await dataSource.runMigrations({ transaction: 'all' });
      expect(migrations.map(({ name }) => name)).toEqual([
        'InitialSchema1710000000000',
      ]);
      await expect(dataSource.showMigrations()).resolves.toBe(false);
    });
  },
);
