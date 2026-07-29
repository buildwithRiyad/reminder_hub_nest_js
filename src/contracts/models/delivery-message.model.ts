export interface DeliveryMessage {
  readonly text: string;
}

export interface EmailDeliveryMessage extends DeliveryMessage {
  readonly recipient: string;
  readonly subject: string;
  readonly html: string;
}

export type TelegramDeliveryMessage = DeliveryMessage;
