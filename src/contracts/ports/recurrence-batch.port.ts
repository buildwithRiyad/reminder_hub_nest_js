export interface RecurrenceBatchResult {
  readonly eventsProcessed: number;
  readonly notificationsCreated: number;
}

export interface RecurrenceBatchPort {
  generateRollingNotifications(): Promise<RecurrenceBatchResult>;
}
