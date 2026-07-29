import { registerAs } from '@nestjs/config';

import {
  readIntegerEnvironmentVariable,
  readOptionalEnvironmentVariable,
} from './environment-variables';

export interface TelegramConfiguration {
  enabled: boolean;
  botToken: string | null;
  botUsername: string | null;
  webhookSecret: string | null;
  timeoutMs: number;
}

export const telegramConfig = registerAs(
  'telegram',
  (): TelegramConfiguration => {
    const botToken = readOptionalEnvironmentVariable('TELEGRAM_BOT_TOKEN');
    const botUsername = readOptionalEnvironmentVariable(
      'TELEGRAM_BOT_USERNAME',
    );

    return {
      enabled: botToken !== null && botUsername !== null,
      botToken,
      botUsername,
      webhookSecret: readOptionalEnvironmentVariable('TELEGRAM_WEBHOOK_SECRET'),
      timeoutMs: readIntegerEnvironmentVariable('TELEGRAM_TIMEOUT_MS'),
    };
  },
);

export default telegramConfig;
