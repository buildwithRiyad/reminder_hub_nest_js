import type { EmailSenderMode } from '../enums';

export interface UserPreferencesSnapshot {
  readonly userId: string;
  readonly email: string;
  readonly timezone: string;
  readonly telegramChatId: string | null;
  readonly emailNotificationEnabled: boolean;
  readonly telegramNotificationEnabled: boolean;
  readonly emailSenderMode: EmailSenderMode;
}
