import type { ReminderRuleSnapshot, Tx } from '../models';

export interface ReminderPatternReaderPort {
  getOwnedPatternRules(
    userId: string,
    patternId: string,
    tx?: Tx,
  ): Promise<ReminderRuleSnapshot[]>;
}
