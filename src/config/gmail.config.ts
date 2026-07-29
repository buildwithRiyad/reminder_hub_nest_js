import { registerAs } from '@nestjs/config';

import {
  readEnvironmentVariableList,
  readIntegerEnvironmentVariable,
  readOptionalEnvironmentVariable,
  readRequiredEnvironmentVariable,
} from './environment-variables';

export interface GmailConfiguration {
  enabled: boolean;
  clientId: string | null;
  clientSecret: string | null;
  callbackUrl: string;
  scopes: readonly string[];
  tokenEncryptionKey: string | null;
  tokenEncryptionKeyId: string;
  sendTimeoutMs: number;
}

export const gmailConfig = registerAs('gmail', (): GmailConfiguration => {
  const clientId = readOptionalEnvironmentVariable('GMAIL_OAUTH_CLIENT_ID');
  const clientSecret = readOptionalEnvironmentVariable(
    'GMAIL_OAUTH_CLIENT_SECRET',
  );

  return {
    enabled: clientId !== null && clientSecret !== null,
    clientId,
    clientSecret,
    callbackUrl: readRequiredEnvironmentVariable('GMAIL_OAUTH_CALLBACK_URL'),
    scopes: readEnvironmentVariableList('GMAIL_OAUTH_SCOPES'),
    tokenEncryptionKey: readOptionalEnvironmentVariable(
      'GMAIL_TOKEN_ENCRYPTION_KEY',
    ),
    tokenEncryptionKeyId: readRequiredEnvironmentVariable(
      'GMAIL_TOKEN_ENCRYPTION_KEY_ID',
    ),
    sendTimeoutMs: readIntegerEnvironmentVariable('GMAIL_SEND_TIMEOUT_MS'),
  };
});

export default gmailConfig;
