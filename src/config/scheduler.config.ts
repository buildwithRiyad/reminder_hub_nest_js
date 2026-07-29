import { registerAs } from '@nestjs/config';

import { readIntegerEnvironmentVariable } from './environment-variables';

export interface SchedulerConfiguration {
  batchSize: number;
  lockKey: number;
  notificationMaxRetries: number;
  scheduledMessageMaxRetries: number;
  retryBaseDelayMinutes: number;
  retryMaxDelayMinutes: number;
  recurringOccurrenceCount: number;
}

export const schedulerConfig = registerAs(
  'scheduler',
  (): SchedulerConfiguration => ({
    batchSize: readIntegerEnvironmentVariable('SCHEDULER_BATCH_SIZE'),
    lockKey: readIntegerEnvironmentVariable('SCHEDULER_LOCK_KEY'),
    notificationMaxRetries: readIntegerEnvironmentVariable(
      'NOTIFICATION_MAX_RETRIES',
    ),
    scheduledMessageMaxRetries: readIntegerEnvironmentVariable(
      'SCHEDULED_MESSAGE_MAX_RETRIES',
    ),
    retryBaseDelayMinutes: readIntegerEnvironmentVariable(
      'RETRY_BASE_DELAY_MINUTES',
    ),
    retryMaxDelayMinutes: readIntegerEnvironmentVariable(
      'RETRY_MAX_DELAY_MINUTES',
    ),
    recurringOccurrenceCount: readIntegerEnvironmentVariable(
      'RECURRING_OCCURRENCE_COUNT',
    ),
  }),
);

export default schedulerConfig;
