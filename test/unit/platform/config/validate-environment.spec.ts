import {
  ApplicationRole,
  GMAIL_SEND_SCOPE,
  NodeEnvironment,
} from '../../../../src/config/environment-variables';

import {
  EnvironmentValidationError,
  validateEnvironment,
} from '../../../../src/config/validate-environment';

const VALID_PRODUCTION_ENVIRONMENT: Record<string, unknown> = {
  NODE_ENV: 'production',
  DATABASE_PASSWORD: 'S3cure-Database-Passphrase-2026',
  JWT_SECRET: 'dHM6TIE6mIkR3RktmcLYj4mmwPjhzSLs8eAxa6n1aYg',
};

describe('validateEnvironment', () => {
  it('applies defaults and safely parses supported booleans and integers', () => {
    const rawEnvironment = Object.freeze({
      PORT: '4100',
      APP_ROLE: 'worker',
      DATABASE_SSL: 'true',
      SWAGGER_ENABLED: 'false',
      SCHEDULER_BATCH_SIZE: '25',
      DEFAULT_TIMEZONE: 'Asia/Dhaka',
      UNRELATED_OPERATING_SYSTEM_VALUE: 'preserved',
    });

    const result = validateEnvironment(rawEnvironment);

    expect(result).toMatchObject({
      NODE_ENV: NodeEnvironment.Development,
      APP_ROLE: ApplicationRole.Worker,
      PORT: 4100,
      DATABASE_SSL: true,
      SWAGGER_ENABLED: false,
      SCHEDULER_BATCH_SIZE: 25,
      DEFAULT_TIMEZONE: 'Asia/Dhaka',
      UNRELATED_OPERATING_SYSTEM_VALUE: 'preserved',
    });
    expect(rawEnvironment.PORT).toBe('4100');
  });

  it('keeps optional providers disabled when their credentials are absent', () => {
    const result = validateEnvironment({});

    expect(result.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(result.GMAIL_OAUTH_CLIENT_ID).toBeUndefined();
    expect(result.SMTP_HOST).toBeUndefined();
    expect(result.TELEGRAM_BOT_TOKEN).toBeUndefined();
  });

  it.each([
    ['SWAGGER_ENABLED', 'yes'],
    ['DATABASE_PORT', '5432.5'],
    ['SCHEDULER_BATCH_SIZE', '0'],
    ['DEFAULT_EVENT_TIME', '24:00:00'],
  ])('rejects an unsafe value for %s', (name, value) => {
    expect(() => validateEnvironment({ [name]: value })).toThrow(
      EnvironmentValidationError,
    );
  });

  it('rejects an invalid default IANA timezone', () => {
    expect(() =>
      validateEnvironment({ DEFAULT_TIMEZONE: 'Mars/Olympus_Mons' }),
    ).toThrow(/DEFAULT_TIMEZONE.*valid IANA timezone/u);
  });

  it.each([
    [
      { DATABASE_POOL_MAX: '1' },
      /DATABASE_POOL_MIN must not exceed DATABASE_POOL_MAX/u,
    ],
    [
      { THROTTLE_LIMIT: '5' },
      /AUTH_THROTTLE_LIMIT must not exceed THROTTLE_LIMIT/u,
    ],
    [
      { RETRY_BASE_DELAY_MINUTES: '500' },
      /RETRY_BASE_DELAY_MINUTES must not exceed RETRY_MAX_DELAY_MINUTES/u,
    ],
  ])(
    'rejects inconsistent numeric limits after defaults are applied',
    (environment, expectedError) => {
      expect(() => validateEnvironment(environment)).toThrow(expectedError);
    },
  );

  it('rejects production startup when mandatory secrets are absent', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow(
      /DATABASE_PASSWORD.*required.*JWT_SECRET.*required/u,
    );
  });

  it('rejects placeholder or weak production secrets without exposing them', () => {
    const weakJwtSecret =
      'development-only-secret-change-before-use-32-bytes-minimum';
    const weakDatabasePassword = 'reminder_dev_password';

    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        JWT_SECRET: weakJwtSecret,
        DATABASE_PASSWORD: weakDatabasePassword,
      }),
    ).toThrow(/placeholder, development, or low-entropy credentials/u);

    try {
      validateEnvironment({
        NODE_ENV: 'production',
        JWT_SECRET: weakJwtSecret,
        DATABASE_PASSWORD: weakDatabasePassword,
      });
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(EnvironmentValidationError);
      expect((error as Error).message).not.toContain(weakJwtSecret);
      expect((error as Error).message).not.toContain(weakDatabasePassword);
    }
  });

  it('accepts a production environment with strong mandatory secrets', () => {
    const result = validateEnvironment(VALID_PRODUCTION_ENVIRONMENT);

    expect(result.NODE_ENV).toBe(NodeEnvironment.Production);
  });

  it('rejects partially configured Google OAuth credentials', () => {
    expect(() =>
      validateEnvironment({ GOOGLE_CLIENT_ID: 'google-client-id' }),
    ).toThrow(/Google OAuth.*GOOGLE_CLIENT_SECRET.*missing/u);
  });

  it('requires a valid encryption key when Gmail OAuth is enabled', () => {
    expect(() =>
      validateEnvironment({
        GMAIL_OAUTH_CLIENT_ID: 'gmail-client-id',
        GMAIL_OAUTH_CLIENT_SECRET: 'gmail-client-secret',
        GMAIL_TOKEN_ENCRYPTION_KEY: 'not-a-32-byte-key',
      }),
    ).toThrow(
      /GMAIL_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key/u,
    );
  });

  it('rejects Gmail scopes broader than send-only access', () => {
    const encryptionKey = Buffer.alloc(32, 7).toString('base64');

    expect(() =>
      validateEnvironment({
        GMAIL_OAUTH_CLIENT_ID: 'gmail-client-id',
        GMAIL_OAUTH_CLIENT_SECRET: 'gmail-client-secret',
        GMAIL_TOKEN_ENCRYPTION_KEY: encryptionKey,
        GMAIL_OAUTH_SCOPES: `${GMAIL_SEND_SCOPE} https://mail.google.com/`,
      }),
    ).toThrow(/GMAIL_OAUTH_SCOPES must contain only/u);
  });

  it('accepts complete Gmail send-only configuration', () => {
    const encryptionKey = Buffer.alloc(32, 9).toString('base64');
    const result = validateEnvironment({
      GMAIL_OAUTH_CLIENT_ID: 'gmail-client-id',
      GMAIL_OAUTH_CLIENT_SECRET: 'gmail-client-secret',
      GMAIL_TOKEN_ENCRYPTION_KEY: encryptionKey,
      GMAIL_OAUTH_SCOPES: GMAIL_SEND_SCOPE,
    });

    expect(result.GMAIL_TOKEN_ENCRYPTION_KEY).toBe(encryptionKey);
  });

  it('requires SMTP authentication values to be supplied together', () => {
    expect(() =>
      validateEnvironment({
        SMTP_HOST: 'smtp.example.com',
        SMTP_USER: 'mailer',
      }),
    ).toThrow(/SMTP_USER and SMTP_PASS must be provided together/u);
  });

  it('rejects a partially configured Telegram provider', () => {
    expect(() =>
      validateEnvironment({
        TELEGRAM_BOT_TOKEN: '123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh',
      }),
    ).toThrow(/Telegram.*TELEGRAM_BOT_USERNAME.*missing/u);
  });
});
