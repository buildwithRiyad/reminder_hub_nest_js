import { format, transports, type Logform } from 'winston';
import type { WinstonModuleOptions } from 'nest-winston';

const REDACTED_VALUE = '[REDACTED]';

const EXACT_SENSITIVE_KEYS = new Set([
  'body',
  'code',
  'content',
  'html',
  'jwt',
  'payload',
  'text',
]);

const SENSITIVE_KEY_FRAGMENTS = [
  'authorization',
  'cookie',
  'emailbody',
  'messagebody',
  'oauthcode',
  'password',
  'refreshtoken',
  'secret',
  'smtppass',
  'token',
] as const;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/gu, '');
}

function isSensitiveKey(key: string): boolean {
  const normalizedKey = normalizeKey(key);

  return (
    EXACT_SENSITIVE_KEYS.has(normalizedKey) ||
    SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalizedKey.includes(fragment))
  );
}

function redactKnownSecretPatterns(value: string): string {
  return value
    .replace(/\bBearer\s+\S+/giu, `Bearer ${REDACTED_VALUE}`)
    .replace(
      /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/gu,
      REDACTED_VALUE,
    )
    .replace(/\b\d{6,12}:[A-Za-z0-9_-]{20,}\b/gu, REDACTED_VALUE)
    .replace(
      /([?&](?:code|access_token|refresh_token)=)[^&\s]+/giu,
      `$1${REDACTED_VALUE}`,
    );
}

function sanitizeValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') {
    return redactKnownSecretPatterns(value);
  }

  if (
    value === null ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint' ||
    typeof value === 'undefined'
  ) {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    return { name: value.name };
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, seen));
  }

  if (typeof value === 'symbol') {
    return value.description ?? 'Symbol';
  }

  if (typeof value === 'function') {
    return value.name.length === 0 ? '[Function]' : `[Function ${value.name}]`;
  }

  if (seen.has(value)) {
    return '[Circular]';
  }

  seen.add(value);

  const sanitized: Record<string, unknown> = {};

  for (const [key, nestedValue] of Object.entries(value)) {
    sanitized[key] = isSensitiveKey(key)
      ? REDACTED_VALUE
      : sanitizeValue(nestedValue, seen);
  }

  return sanitized;
}

export function redactSensitiveValues(value: unknown): unknown {
  return sanitizeValue(value, new WeakSet<object>());
}

const redactSensitiveFormat = format(
  (info: Logform.TransformableInfo): Logform.TransformableInfo => {
    const mutableInfo = info as Record<string, unknown>;

    for (const [key, value] of Object.entries(mutableInfo)) {
      mutableInfo[key] = isSensitiveKey(key)
        ? REDACTED_VALUE
        : redactSensitiveValues(value);
    }

    const splatSymbol = Symbol.for('splat');
    const splat = info[splatSymbol];

    if (splat !== undefined) {
      info[splatSymbol] = redactSensitiveValues(splat);
    }

    return info;
  },
);

function createPrettyFormat(): Logform.Format {
  return format.combine(
    format.colorize({ all: true }),
    format.printf((info) => {
      const { timestamp, level, message, ...metadata } = info;
      const metadataText =
        Object.keys(metadata).length === 0
          ? ''
          : ` ${JSON.stringify(metadata)}`;

      return `${String(timestamp)} ${String(level)} ${String(message)}${metadataText}`;
    }),
  );
}

export function createWinstonOptions(
  level: string,
  pretty: boolean,
): WinstonModuleOptions {
  return {
    level,
    defaultMeta: {
      service: 'reminder-platform-backend',
    },
    format: format.combine(
      format.timestamp(),
      redactSensitiveFormat(),
      pretty ? createPrettyFormat() : format.json(),
    ),
    transports: [new transports.Console()],
  };
}
