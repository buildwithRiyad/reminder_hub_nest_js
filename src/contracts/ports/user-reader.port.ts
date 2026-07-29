import type { Tx, UserPreferencesSnapshot } from '../models';

export interface UserReaderPort {
  getUserPreferences(userId: string, tx?: Tx): Promise<UserPreferencesSnapshot>;
}
