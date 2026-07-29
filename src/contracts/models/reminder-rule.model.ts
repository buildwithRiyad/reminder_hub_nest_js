import type { RecurrenceFrequency, ReminderType, ReminderUnit } from '../enums';

export interface ReminderRuleSnapshot {
  readonly id?: string;
  readonly amount: number;
  readonly unit: ReminderUnit;
  readonly type: ReminderType;
}

export interface RecurringRuleSnapshot {
  readonly id?: string;
  readonly eventId: string;
  readonly frequency: RecurrenceFrequency;
  readonly interval: number;
  readonly startDate: string;
  readonly endDate: string | null;
}
