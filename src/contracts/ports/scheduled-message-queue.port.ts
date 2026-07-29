import type { NotificationChannel, ScheduledMessageStatus } from '../enums';

export interface ScheduledMessageQueueItem {
  readonly id: string;
  readonly claimToken: string;
  readonly userId: string;
  readonly channel: NotificationChannel;
  readonly recipient: string;
  readonly message: string;
  readonly scheduledAt: Date;
  readonly status: ScheduledMessageStatus;
  readonly retryCount: number;
}

export interface ScheduledMessageQueuePort {
  claimDueBatch(limit: number, now: Date): Promise<ScheduledMessageQueueItem[]>;

  deliverClaimed(item: ScheduledMessageQueueItem): Promise<void>;
}
