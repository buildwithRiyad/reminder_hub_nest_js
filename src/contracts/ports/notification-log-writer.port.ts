import type { Tx } from '../models';

export interface NotificationLogWriterPort {
  logNotificationSuccess(input: object, tx?: Tx): Promise<void>;
  logNotificationFailure(input: object, tx?: Tx): Promise<void>;
  logScheduledMessageSuccess(input: object, tx?: Tx): Promise<void>;
  logScheduledMessageFailure(input: object, tx?: Tx): Promise<void>;
}
