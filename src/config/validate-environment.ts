import Joi, {
  type CustomHelpers,
  type ErrorReport,
  type ObjectSchema,
} from 'joi';

import {
  ApplicationLogLevel,
  ApplicationRole,
  type EnvironmentVariableName,
  type EnvironmentVariables,
  GMAIL_SEND_SCOPE,
  NodeEnvironment,
} from './environment-variables';

const DEVELOPMENT_JWT_SECRET =
  'development-only-jwt-secret-change-before-production';
const DEVELOPMENT_DATABASE_PASSWORD = 'development-only-database-password';
const DEVELOPMENT_TELEGRAM_WEBHOOK_SECRET =
  'development-only-telegram-webhook-secret';

const optionalCredential = Joi.string().trim().empty('').optional();
const positiveInteger = Joi.number().integer().min(1);
const nonNegativeInteger = Joi.number().integer().min(0);

function validateIanaTimezone(
  value: string,
  helpers: CustomHelpers<string>,
): string | ErrorReport {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return value;
  } catch {
    return helpers.message({
      custom: '{{#label}} must be a valid IANA timezone name',
    });
  }
}

function isWeakSecret(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  const knownWeakValues = new Set([
    'change-me',
    'password',
    'postgres',
    'reminder_dev_password',
    'secret',
  ]);

  return (
    knownWeakValues.has(normalized) ||
    normalized.startsWith('replace-with') ||
    normalized.includes('development-only') ||
    /^([a-z0-9])\1+$/i.test(normalized) ||
    new Set(normalized).size < 6
  );
}

function rejectWeakSecret(
  value: string,
  helpers: CustomHelpers<string>,
): string | ErrorReport {
  if (isWeakSecret(value)) {
    return helpers.message({
      custom:
        '{{#label}} must not use placeholder, development, or low-entropy credentials',
    });
  }

  return value;
}

const productionJwtSecret = Joi.string()
  .trim()
  .min(32)
  .required()
  .custom(rejectWeakSecret, 'strong production JWT secret');

const productionDatabasePassword = Joi.string()
  .trim()
  .min(12)
  .required()
  .custom(rejectWeakSecret, 'strong production database password');

const environmentSchema: ObjectSchema<EnvironmentVariables> =
  Joi.object<EnvironmentVariables>({
    NODE_ENV: Joi.string()
      .valid(...Object.values(NodeEnvironment))
      .default(NodeEnvironment.Development),
    APP_ROLE: Joi.string()
      .valid(...Object.values(ApplicationRole))
      .default(ApplicationRole.Api),
    PORT: Joi.number().port().default(3000),
    API_PREFIX: Joi.string()
      .trim()
      .pattern(/^[a-zA-Z0-9](?:[a-zA-Z0-9/_-]*[a-zA-Z0-9])?$/)
      .default('api/v1'),
    SWAGGER_ENABLED: Joi.boolean().default(true),
    FRONTEND_URL: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://localhost:3001'),

    DATABASE_HOST: Joi.string().trim().hostname().default('postgres'),
    DATABASE_PORT: Joi.number().port().default(5432),
    DATABASE_NAME: Joi.string()
      .trim()
      .min(1)
      .max(63)
      .default('reminder_platform'),
    DATABASE_USER: Joi.string().trim().min(1).max(63).default('reminder_app'),
    DATABASE_PASSWORD: Joi.when('NODE_ENV', {
      is: NodeEnvironment.Production,
      then: productionDatabasePassword,
      otherwise: Joi.string()
        .trim()
        .min(1)
        .default(DEVELOPMENT_DATABASE_PASSWORD),
    }),
    DATABASE_SSL: Joi.boolean().default(false),
    DATABASE_POOL_MAX: positiveInteger.max(1_000).default(20),
    DATABASE_POOL_MIN: nonNegativeInteger
      .max(Joi.ref('DATABASE_POOL_MAX'))
      .default(2),
    DATABASE_CONNECTION_TIMEOUT_MS: positiveInteger
      .max(300_000)
      .default(10_000),

    JWT_SECRET: Joi.when('NODE_ENV', {
      is: NodeEnvironment.Production,
      then: productionJwtSecret,
      otherwise: Joi.string().trim().min(32).default(DEVELOPMENT_JWT_SECRET),
    }),
    JWT_EXPIRES_IN: Joi.string()
      .trim()
      .pattern(/^\d+(?:ms|s|m|h|d|w|y)$/)
      .default('15m'),
    JWT_COOKIE_NAME: Joi.string()
      .trim()
      .pattern(/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/)
      .default('access_token'),
    JWT_COOKIE_SECURE: Joi.boolean().default(false),

    GOOGLE_CLIENT_ID: optionalCredential,
    GOOGLE_CLIENT_SECRET: optionalCredential,
    GOOGLE_CALLBACK_URL: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://localhost:3000/api/v1/auth/google/callback'),

    GMAIL_OAUTH_CLIENT_ID: optionalCredential,
    GMAIL_OAUTH_CLIENT_SECRET: optionalCredential,
    GMAIL_OAUTH_CALLBACK_URL: Joi.string()
      .uri({ scheme: ['http', 'https'] })
      .default('http://localhost:3000/api/v1/email-accounts/gmail/callback'),
    GMAIL_OAUTH_SCOPES: Joi.string().trim().default(GMAIL_SEND_SCOPE),
    GMAIL_TOKEN_ENCRYPTION_KEY: optionalCredential,
    GMAIL_TOKEN_ENCRYPTION_KEY_ID: Joi.string()
      .trim()
      .pattern(/^[A-Za-z0-9._-]+$/)
      .default('v1'),
    GMAIL_SEND_TIMEOUT_MS: positiveInteger.max(300_000).default(10_000),
    ALLOW_SYSTEM_EMAIL_FALLBACK: Joi.boolean().default(true),

    SMTP_HOST: optionalCredential,
    SMTP_PORT: Joi.number().port().default(587),
    SMTP_USER: optionalCredential,
    SMTP_PASS: optionalCredential,
    SMTP_FROM: Joi.string()
      .trim()
      .min(3)
      .max(320)
      .default('Reminder Platform <no-reply@example.com>'),
    SMTP_SECURE: Joi.boolean().default(false),
    SMTP_POOL_MAX_CONNECTIONS: positiveInteger.max(100).default(5),
    SMTP_POOL_MAX_MESSAGES: positiveInteger.max(100_000).default(100),
    SMTP_TIMEOUT_MS: positiveInteger.max(300_000).default(10_000),

    TELEGRAM_BOT_TOKEN: optionalCredential,
    TELEGRAM_BOT_USERNAME: optionalCredential,
    TELEGRAM_WEBHOOK_SECRET: optionalCredential.default(
      DEVELOPMENT_TELEGRAM_WEBHOOK_SECRET,
    ),
    TELEGRAM_TIMEOUT_MS: positiveInteger.max(300_000).default(10_000),

    LOG_LEVEL: Joi.string()
      .valid(...Object.values(ApplicationLogLevel))
      .default(ApplicationLogLevel.Info),
    LOG_PRETTY: Joi.boolean().default(false),

    THROTTLE_TTL_MS: positiveInteger.max(86_400_000).default(60_000),
    THROTTLE_LIMIT: positiveInteger.max(1_000_000).default(100),
    AUTH_THROTTLE_LIMIT: positiveInteger
      .max(Joi.ref('THROTTLE_LIMIT'))
      .default(10),

    SCHEDULER_BATCH_SIZE: positiveInteger.max(10_000).default(100),
    SCHEDULER_LOCK_KEY: Joi.number()
      .integer()
      .min(Number.MIN_SAFE_INTEGER)
      .max(Number.MAX_SAFE_INTEGER)
      .default(78_324_591),
    NOTIFICATION_MAX_RETRIES: nonNegativeInteger.max(100).default(5),
    SCHEDULED_MESSAGE_MAX_RETRIES: nonNegativeInteger.max(100).default(5),
    RETRY_BASE_DELAY_MINUTES: positiveInteger.max(10_080).default(5),
    RETRY_MAX_DELAY_MINUTES: positiveInteger
      .max(43_200)
      .min(Joi.ref('RETRY_BASE_DELAY_MINUTES'))
      .default(360),
    RECURRING_OCCURRENCE_COUNT: positiveInteger.max(1_000).default(3),

    DEFAULT_TIMEZONE: Joi.string()
      .trim()
      .max(64)
      .custom(validateIanaTimezone, 'IANA timezone validation')
      .default('UTC'),
    DEFAULT_EVENT_TIME: Joi.string()
      .pattern(/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/)
      .default('09:00:00'),
  }).unknown(true);

export class EnvironmentValidationError extends Error {
  public constructor(message: string) {
    super(`Environment validation failed: ${message}`);
    this.name = 'EnvironmentValidationError';
  }
}

function hasValue(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function requireEnvironmentVariables(
  environment: EnvironmentVariables,
  feature: string,
  names: readonly EnvironmentVariableName[],
): void {
  const missing = names.filter((name) => !hasValue(environment[name]));

  if (missing.length > 0) {
    throw new EnvironmentValidationError(
      `${feature} is enabled but ${missing.join(', ')} ${
        missing.length === 1 ? 'is' : 'are'
      } missing`,
    );
  }
}

function assertStrongProductionProviderSecret(
  environment: EnvironmentVariables,
  name: EnvironmentVariableName,
  minimumLength: number,
): void {
  const value = environment[name];

  if (
    environment.NODE_ENV === NodeEnvironment.Production &&
    (!hasValue(value) || value.length < minimumLength || isWeakSecret(value))
  ) {
    throw new EnvironmentValidationError(
      `${name} must be a strong production credential`,
    );
  }
}

function isCanonicalBase64Key(value: string, expectedBytes: number): boolean {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return false;
  }

  const decoded = Buffer.from(value, 'base64');
  return (
    decoded.length === expectedBytes && decoded.toString('base64') === value
  );
}

function validateNumericRelationships(environment: EnvironmentVariables): void {
  if (environment.DATABASE_POOL_MIN > environment.DATABASE_POOL_MAX) {
    throw new EnvironmentValidationError(
      'DATABASE_POOL_MIN must not exceed DATABASE_POOL_MAX',
    );
  }

  if (environment.AUTH_THROTTLE_LIMIT > environment.THROTTLE_LIMIT) {
    throw new EnvironmentValidationError(
      'AUTH_THROTTLE_LIMIT must not exceed THROTTLE_LIMIT',
    );
  }

  if (
    environment.RETRY_BASE_DELAY_MINUTES > environment.RETRY_MAX_DELAY_MINUTES
  ) {
    throw new EnvironmentValidationError(
      'RETRY_BASE_DELAY_MINUTES must not exceed RETRY_MAX_DELAY_MINUTES',
    );
  }
}

function validateProviderConfiguration(
  environment: EnvironmentVariables,
): void {
  const googleEnabled =
    hasValue(environment.GOOGLE_CLIENT_ID) ||
    hasValue(environment.GOOGLE_CLIENT_SECRET);

  if (googleEnabled) {
    requireEnvironmentVariables(environment, 'Google OAuth', [
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      'GOOGLE_CALLBACK_URL',
    ]);
    assertStrongProductionProviderSecret(
      environment,
      'GOOGLE_CLIENT_SECRET',
      16,
    );
  }

  const gmailEnabled =
    hasValue(environment.GMAIL_OAUTH_CLIENT_ID) ||
    hasValue(environment.GMAIL_OAUTH_CLIENT_SECRET);

  if (gmailEnabled) {
    requireEnvironmentVariables(environment, 'Gmail OAuth', [
      'GMAIL_OAUTH_CLIENT_ID',
      'GMAIL_OAUTH_CLIENT_SECRET',
      'GMAIL_OAUTH_CALLBACK_URL',
      'GMAIL_TOKEN_ENCRYPTION_KEY',
      'GMAIL_TOKEN_ENCRYPTION_KEY_ID',
    ]);
    assertStrongProductionProviderSecret(
      environment,
      'GMAIL_OAUTH_CLIENT_SECRET',
      16,
    );

    const encryptionKey = environment.GMAIL_TOKEN_ENCRYPTION_KEY;
    if (!hasValue(encryptionKey) || !isCanonicalBase64Key(encryptionKey, 32)) {
      throw new EnvironmentValidationError(
        'GMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key',
      );
    }

    const scopes = environment.GMAIL_OAUTH_SCOPES.split(/[\s,]+/).filter(
      (scope) => scope.length > 0,
    );
    if (scopes.length !== 1 || scopes[0] !== GMAIL_SEND_SCOPE) {
      throw new EnvironmentValidationError(
        `GMAIL_OAUTH_SCOPES must contain only ${GMAIL_SEND_SCOPE}`,
      );
    }
  }

  const smtpEnabled =
    hasValue(environment.SMTP_HOST) ||
    hasValue(environment.SMTP_USER) ||
    hasValue(environment.SMTP_PASS);

  if (smtpEnabled) {
    requireEnvironmentVariables(environment, 'SMTP', ['SMTP_HOST']);

    const hasUser = hasValue(environment.SMTP_USER);
    const hasPassword = hasValue(environment.SMTP_PASS);
    if (hasUser !== hasPassword) {
      throw new EnvironmentValidationError(
        'SMTP_USER and SMTP_PASS must be provided together',
      );
    }

    if (hasPassword) {
      assertStrongProductionProviderSecret(environment, 'SMTP_PASS', 8);
    }
  }

  const telegramEnabled =
    hasValue(environment.TELEGRAM_BOT_TOKEN) ||
    hasValue(environment.TELEGRAM_BOT_USERNAME);

  if (telegramEnabled) {
    requireEnvironmentVariables(environment, 'Telegram', [
      'TELEGRAM_BOT_TOKEN',
      'TELEGRAM_BOT_USERNAME',
      'TELEGRAM_WEBHOOK_SECRET',
    ]);
    assertStrongProductionProviderSecret(environment, 'TELEGRAM_BOT_TOKEN', 20);
    assertStrongProductionProviderSecret(
      environment,
      'TELEGRAM_WEBHOOK_SECRET',
      16,
    );
  }
}

export function validateEnvironment(
  rawEnvironment: Record<string, unknown>,
): EnvironmentVariables {
  const result = environmentSchema.validate(rawEnvironment, {
    abortEarly: false,
    allowUnknown: true,
    convert: true,
  });

  if (result.error !== undefined) {
    const messages = result.error.details
      .map((detail) => detail.message)
      .join('; ');
    throw new EnvironmentValidationError(messages);
  }

  validateNumericRelationships(result.value);
  validateProviderConfiguration(result.value);
  return result.value;
}
