import { registerAs } from '@nestjs/config';

import {
  readBooleanEnvironmentVariable,
  readIntegerEnvironmentVariable,
  readRequiredEnvironmentVariable,
} from './environment-variables';

export interface DatabaseConfiguration {
  type: 'postgres';
  host: string;
  port: number;
  name: string;
  user: string;
  password: string;
  ssl: boolean;
  pool: {
    min: number;
    max: number;
  };
  connectionTimeoutMs: number;
  synchronize: false;
}

export const databaseConfig = registerAs(
  'database',
  (): DatabaseConfiguration => ({
    type: 'postgres',
    host: readRequiredEnvironmentVariable('DATABASE_HOST'),
    port: readIntegerEnvironmentVariable('DATABASE_PORT'),
    name: readRequiredEnvironmentVariable('DATABASE_NAME'),
    user: readRequiredEnvironmentVariable('DATABASE_USER'),
    password: readRequiredEnvironmentVariable('DATABASE_PASSWORD'),
    ssl: readBooleanEnvironmentVariable('DATABASE_SSL'),
    pool: {
      min: readIntegerEnvironmentVariable('DATABASE_POOL_MIN'),
      max: readIntegerEnvironmentVariable('DATABASE_POOL_MAX'),
    },
    connectionTimeoutMs: readIntegerEnvironmentVariable(
      'DATABASE_CONNECTION_TIMEOUT_MS',
    ),
    synchronize: false,
  }),
);

export default databaseConfig;
