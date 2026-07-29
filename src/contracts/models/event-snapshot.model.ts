import type { EventStatus } from '../enums';

export interface EventSnapshot {
  readonly id: string;
  readonly userId: string;
  readonly title: string;
  readonly description: string | null;
  readonly eventDate: string;
  readonly eventTime: string;
  readonly timezone: string;
  readonly category: string;
  readonly status: EventStatus;
  readonly isRecurring: boolean;
}
