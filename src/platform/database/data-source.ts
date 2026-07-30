import 'dotenv/config';
import 'reflect-metadata';

import { DataSource, type DataSourceOptions } from 'typeorm';

import { InitialSchema1710000000000 } from '../../database/migrations/1710000000000-initial-schema';
import {
  EventEntity,
  GmailConnectionEntity,
  NotificationEntity,
  NotificationLogEntity,
  RecurringRuleEntity,
  ReminderPatternEntity,
  ReminderRuleEntity,
  ScheduledMessageEntity,
  UserEntity,
} from '../../persistence/entities';
import { validateEnvironment } from '../../config/validate-environment';

export interface DatabasePoolSettings {
  readonly min: number;
  readonly max: number;
  readonly connectionTimeoutMillis: number;
}

export type ReminderDataSourceOptions = Extract<
  DataSourceOptions,
  { type: 'postgres' }
> & {
  readonly synchronize: false;
  readonly ssl: false | { readonly rejectUnauthorized: true };
  readonly extra: DatabasePoolSettings;
};

export const DATABASE_ENTITIES = [
  UserEntity,
  GmailConnectionEntity,
  EventEntity,
  ReminderPatternEntity,
  ReminderRuleEntity,
  RecurringRuleEntity,
  NotificationEntity,
  ScheduledMessageEntity,
  NotificationLogEntity,
];

export const DATABASE_MIGRATIONS = [InitialSchema1710000000000];

export function createDataSourceOptions(
  rawEnvironment: Record<string, unknown> = process.env,
): ReminderDataSourceOptions {
  const environment = validateEnvironment(rawEnvironment);

  return {
    type: 'postgres',
    host: environment.DATABASE_HOST,
    port: environment.DATABASE_PORT,
    username: environment.DATABASE_USER,
    password: environment.DATABASE_PASSWORD,
    database: environment.DATABASE_NAME,
    ssl: environment.DATABASE_SSL ? { rejectUnauthorized: true } : false,
    connectTimeoutMS: environment.DATABASE_CONNECTION_TIMEOUT_MS,
    applicationName: 'reminder-platform',
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    entities: DATABASE_ENTITIES,
    migrations: DATABASE_MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    migrationsTransactionMode: 'all',
    synchronize: false,
    logging: false,
    extra: {
      min: environment.DATABASE_POOL_MIN,
      max: environment.DATABASE_POOL_MAX,
      connectionTimeoutMillis: environment.DATABASE_CONNECTION_TIMEOUT_MS,
    },
  };
}

const AppDataSource = new DataSource(createDataSourceOptions());

export default AppDataSource;
