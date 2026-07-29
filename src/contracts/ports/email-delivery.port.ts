import type { EmailDeliveryMessage, ProviderResult } from '../models';

export interface EmailDeliveryPort {
  sendReminder(
    userId: string,
    input: EmailDeliveryMessage,
  ): Promise<ProviderResult>;

  sendScheduledMessage(
    userId: string,
    input: EmailDeliveryMessage,
  ): Promise<ProviderResult>;
}
