import { redactSensitiveValues } from '../../../../src/platform/observability/winston.config';

describe('Winston sensitive-data redaction', () => {
  it('redacts nested credentials, provider tokens and message bodies', () => {
    const input = {
      requestId: 'request-1',
      authorization: 'Bearer access-token',
      nested: {
        refresh_token: 'refresh-token-value',
        smtpPassword: 'smtp-password',
        telegramBotToken: '123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh',
        body: {
          subject: 'Private reminder',
          text: 'Private message body',
        },
        messageBody: 'Private provider message',
      },
    };

    expect(redactSensitiveValues(input)).toEqual({
      requestId: 'request-1',
      authorization: '[REDACTED]',
      nested: {
        refresh_token: '[REDACTED]',
        smtpPassword: '[REDACTED]',
        telegramBotToken: '[REDACTED]',
        body: '[REDACTED]',
        messageBody: '[REDACTED]',
      },
    });
  });

  it('redacts secret patterns embedded in otherwise safe strings', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.payload.signature';
    const telegramToken = '123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh';
    const oauthUrl =
      'https://app.example/callback?code=oauth-secret&state=safe-state';
    const result = redactSensitiveValues({
      message: `Bearer ${jwt} ${telegramToken} ${oauthUrl}`,
    });
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(jwt);
    expect(serialized).not.toContain(telegramToken);
    expect(serialized).not.toContain('oauth-secret');
    expect(serialized).toContain('safe-state');
  });

  it('handles Error objects and circular metadata without logging messages', () => {
    const metadata: Record<string, unknown> = {
      error: new Error('SMTP password was exposed'),
    };
    metadata['self'] = metadata;

    expect(redactSensitiveValues(metadata)).toEqual({
      error: { name: 'Error' },
      self: '[Circular]',
    });
  });
});
