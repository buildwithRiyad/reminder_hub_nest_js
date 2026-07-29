import type { ProviderResult, TelegramDeliveryMessage } from '../models';

export interface TelegramDeliveryPort {
  sendReminder(
    chatId: string,
    input: TelegramDeliveryMessage,
  ): Promise<ProviderResult>;

  sendScheduledMessage(
    chatId: string,
    input: TelegramDeliveryMessage,
  ): Promise<ProviderResult>;
}
