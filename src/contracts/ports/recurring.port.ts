import type { EventSnapshot, RecurringRuleSnapshot, Tx } from '../models';

export type RecurringRuleInput = Omit<RecurringRuleSnapshot, 'id' | 'eventId'>;

export interface RecurringPort {
  getRule(
    userId: string,
    eventId: string,
    tx?: Tx,
  ): Promise<RecurringRuleSnapshot | null>;

  upsertRule(
    userId: string,
    eventId: string,
    input: RecurringRuleInput,
    tx?: Tx,
  ): Promise<RecurringRuleSnapshot>;

  deleteRule(userId: string, eventId: string, tx?: Tx): Promise<void>;

  generateNextOccurrences(
    event: EventSnapshot,
    rule: RecurringRuleSnapshot,
    count: number,
  ): string[];
}
