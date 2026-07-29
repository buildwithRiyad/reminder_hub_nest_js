import type { EventSnapshot, ReminderRuleSnapshot, Tx } from '../models';

export interface ReminderRulesPort {
  listEventRules(
    userId: string,
    eventId: string,
    tx?: Tx,
  ): Promise<ReminderRuleSnapshot[]>;

  createEventRules(
    userId: string,
    eventId: string,
    rules: ReminderRuleSnapshot[],
    tx?: Tx,
  ): Promise<ReminderRuleSnapshot[]>;

  replaceEventRules(
    userId: string,
    eventId: string,
    rules: ReminderRuleSnapshot[],
    tx?: Tx,
  ): Promise<ReminderRuleSnapshot[]>;

  deleteEventRule(
    userId: string,
    eventId: string,
    ruleId: string,
    tx?: Tx,
  ): Promise<void>;

  calculateScheduledAt(
    event: EventSnapshot,
    occurrenceDate: string,
    rule: ReminderRuleSnapshot,
  ): Date;
}
