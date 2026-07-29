export enum NodeEnvironment {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

export enum ApplicationRole {
  Api = 'api',
  Worker = 'worker',
}

export enum ApplicationLogLevel {
  Error = 'error',
  Warn = 'warn',
  Info = 'info',
  Http = 'http',
  Verbose = 'verbose',
  Debug = 'debug',
  Silly = 'silly',
}

export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

export interface EnvironmentVariables {
  NODE_ENV: NodeEnvironment;
  APP_ROLE: ApplicationRole;
  PORT: number;
  API_PREFIX: string;
  SWAGGER_ENABLED: boolean;
  FRONTEND_URL: string;

  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_NAME: string;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_SSL: boolean;
  DATABASE_POOL_MAX: number;
  DATABASE_POOL_MIN: number;
  DATABASE_CONNECTION_TIMEOUT_MS: number;

  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_COOKIE_NAME: string;
  JWT_COOKIE_SECURE: boolean;

  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_CALLBACK_URL: string;

  GMAIL_OAUTH_CLIENT_ID?: string;
  GMAIL_OAUTH_CLIENT_SECRET?: string;
  GMAIL_OAUTH_CALLBACK_URL: string;
  GMAIL_OAUTH_SCOPES: string;
  GMAIL_TOKEN_ENCRYPTION_KEY?: string;
  GMAIL_TOKEN_ENCRYPTION_KEY_ID: string;
  GMAIL_SEND_TIMEOUT_MS: number;
  ALLOW_SYSTEM_EMAIL_FALLBACK: boolean;

  SMTP_HOST?: string;
  SMTP_PORT: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM: string;
  SMTP_SECURE: boolean;
  SMTP_POOL_MAX_CONNECTIONS: number;
  SMTP_POOL_MAX_MESSAGES: number;
  SMTP_TIMEOUT_MS: number;

  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_BOT_USERNAME?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_TIMEOUT_MS: number;

  LOG_LEVEL: ApplicationLogLevel;
  LOG_PRETTY: boolean;

  THROTTLE_TTL_MS: number;
  THROTTLE_LIMIT: number;
  AUTH_THROTTLE_LIMIT: number;

  SCHEDULER_BATCH_SIZE: number;
  SCHEDULER_LOCK_KEY: number;
  NOTIFICATION_MAX_RETRIES: number;
  SCHEDULED_MESSAGE_MAX_RETRIES: number;
  RETRY_BASE_DELAY_MINUTES: number;
  RETRY_MAX_DELAY_MINUTES: number;
  RECURRING_OCCURRENCE_COUNT: number;

  DEFAULT_TIMEZONE: string;
  DEFAULT_EVENT_TIME: string;
}

export type EnvironmentVariableName = keyof EnvironmentVariables;

export function readRequiredEnvironmentVariable(
  name: EnvironmentVariableName,
): string {
  const value = process.env[name]?.trim();

  if (value === undefined || value.length === 0) {
    throw new Error(`Validated environment variable ${name} is unavailable`);
  }

  return value;
}

export function readOptionalEnvironmentVariable(
  name: EnvironmentVariableName,
): string | null {
  const value = process.env[name]?.trim();
  return value === undefined || value.length === 0 ? null : value;
}

export function readIntegerEnvironmentVariable(
  name: EnvironmentVariableName,
): number {
  const value = readRequiredEnvironmentVariable(name);
  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Validated environment variable ${name} is not an integer`);
  }

  return parsed;
}

export function readBooleanEnvironmentVariable(
  name: EnvironmentVariableName,
): boolean {
  const value = readRequiredEnvironmentVariable(name);

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw new Error(`Validated environment variable ${name} is not a boolean`);
}

export function readEnvironmentVariableList(
  name: EnvironmentVariableName,
): readonly string[] {
  return readRequiredEnvironmentVariable(name)
    .split(/[\s,]+/)
    .filter((value) => value.length > 0);
}
