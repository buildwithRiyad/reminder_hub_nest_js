import { registerAs } from '@nestjs/config';

import {
  readBooleanEnvironmentVariable,
  readIntegerEnvironmentVariable,
  readOptionalEnvironmentVariable,
  readRequiredEnvironmentVariable,
} from './environment-variables';

export interface EmailConfiguration {
  enabled: boolean;
  host: string | null;
  port: number;
  user: string | null;
  password: string | null;
  from: string;
  secure: boolean;
  poolMaxConnections: number;
  poolMaxMessages: number;
  timeoutMs: number;
  allowSystemFallback: boolean;
}

export const emailConfig = registerAs('email', (): EmailConfiguration => {
  const host = readOptionalEnvironmentVariable('SMTP_HOST');

  return {
    enabled: host !== null,
    host,
    port: readIntegerEnvironmentVariable('SMTP_PORT'),
    user: readOptionalEnvironmentVariable('SMTP_USER'),
    password: readOptionalEnvironmentVariable('SMTP_PASS'),
    from: readRequiredEnvironmentVariable('SMTP_FROM'),
    secure: readBooleanEnvironmentVariable('SMTP_SECURE'),
    poolMaxConnections: readIntegerEnvironmentVariable(
      'SMTP_POOL_MAX_CONNECTIONS',
    ),
    poolMaxMessages: readIntegerEnvironmentVariable('SMTP_POOL_MAX_MESSAGES'),
    timeoutMs: readIntegerEnvironmentVariable('SMTP_TIMEOUT_MS'),
    allowSystemFallback: readBooleanEnvironmentVariable(
      'ALLOW_SYSTEM_EMAIL_FALLBACK',
    ),
  };
});

export default emailConfig;
