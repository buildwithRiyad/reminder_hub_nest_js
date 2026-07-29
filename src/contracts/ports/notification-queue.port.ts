import type { NotificationChannel, NotificationStatus } from '../enums';

export interface NotificationQueueItem {
  readonly id: string;
  readonly claimToken: string;
  readonly userId: string;
  readonly eventId: string;
  readonly channel: NotificationChannel;
  readonly scheduledAt: Date;
  readonly status: NotificationStatus;
  readonly retryCount: number;
}

export interface NotificationQueuePort {
  claimDueBatch(limit: number, now: Date): Promise<NotificationQueueItem[]>;

  deliverClaimed(item: NotificationQueueItem): Promise<void>;
}
