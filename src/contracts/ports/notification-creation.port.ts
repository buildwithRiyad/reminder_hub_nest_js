import type { Tx } from '../models';

export interface NotificationCreationPort {
  generateForEvent(userId: string, eventId: string, tx?: Tx): Promise<number>;

  cancelPendingByEvent(
    userId: string,
    eventId: string,
    tx?: Tx,
  ): Promise<number>;
}
