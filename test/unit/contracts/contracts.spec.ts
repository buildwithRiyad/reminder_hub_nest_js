import {
  DeliveryProvider,
  EmailProvider,
  EmailSenderMode,
  EventStatus,
  GmailConnectionStatus,
  NotificationChannel,
  NotificationLogStatus,
  NotificationOccurrenceType,
  NotificationStatus,
  RecurrenceFrequency,
  ReminderType,
  ReminderUnit,
  ScheduledMessageStatus,
  TOKENS,
} from '../../../src/contracts';

import type {
  EmailDeliveryMessage,
  EmailDeliveryPort,
  NotificationQueueItem,
  NotificationQueuePort,
  ProviderResult,
  UserPreferencesSnapshot,
  UserReaderPort,
} from '../../../src/contracts';

class ResourceNotFoundError extends Error {
  readonly statusCode = 404;
}

class InMemoryUserReader implements UserReaderPort {
  constructor(
    private readonly users: ReadonlyMap<string, UserPreferencesSnapshot>,
  ) {}

  getUserPreferences(userId: string): Promise<UserPreferencesSnapshot> {
    const user = this.users.get(userId);

    if (user === undefined) {
      return Promise.reject(new ResourceNotFoundError('USER_NOT_FOUND'));
    }

    return Promise.resolve(user);
  }
}

class DeterministicNotificationQueue implements NotificationQueuePort {
  readonly deliveredIds: string[] = [];

  constructor(private readonly items: readonly NotificationQueueItem[]) {}

  claimDueBatch(limit: number, now: Date): Promise<NotificationQueueItem[]> {
    const dueItems = this.items
      .filter(
        (item) =>
          item.status === NotificationStatus.PENDING && item.scheduledAt <= now,
      )
      .sort((left, right) => {
        const scheduledDifference =
          left.scheduledAt.getTime() - right.scheduledAt.getTime();

        return scheduledDifference === 0
          ? left.id.localeCompare(right.id)
          : scheduledDifference;
      })
      .slice(0, limit);

    return Promise.resolve(dueItems);
  }

  deliverClaimed(item: NotificationQueueItem): Promise<void> {
    this.deliveredIds.push(item.id);
    return Promise.resolve();
  }
}

describe('frozen contracts', () => {
  describe('enum validation', () => {
    it.each([
      [EventStatus, ['ACTIVE', 'COMPLETED', 'CANCELLED']],
      [ReminderType, ['BEFORE', 'AFTER']],
      [ReminderUnit, ['MINUTE', 'HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR']],
      [RecurrenceFrequency, ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM']],
      [NotificationChannel, ['EMAIL', 'TELEGRAM']],
      [NotificationStatus, ['PENDING', 'SENT', 'FAILED', 'CANCELLED']],
      [NotificationLogStatus, ['SENT', 'FAILED']],
      [NotificationOccurrenceType, ['BASE', 'RECURRING']],
      [ScheduledMessageStatus, ['PENDING', 'SENT', 'FAILED', 'CANCELLED']],
      [EmailSenderMode, ['SYSTEM', 'USER_GMAIL']],
      [GmailConnectionStatus, ['CONNECTED', 'REAUTH_REQUIRED', 'REVOKED']],
      [EmailProvider, ['SMTP', 'GMAIL_API']],
      [DeliveryProvider, ['SMTP', 'GMAIL_API', 'TELEGRAM_BOT_API']],
    ])('exports the exact allowed values', (contractEnum, expectedValues) => {
      expect(Object.values(contractEnum)).toEqual(expectedValues);
    });
  });

  describe('dependency injection tokens', () => {
    it('exports unique Symbol tokens with stable descriptions', () => {
      const tokenEntries = Object.entries(TOKENS);
      const tokens = tokenEntries.map(([, token]) => token);

      expect(tokens).toHaveLength(11);

      expect(tokens.every((token) => typeof token === 'symbol')).toBe(true);

      expect(new Set(tokens).size).toBe(tokens.length);

      expect(tokens.map((token) => token.description)).toEqual(
        tokenEntries.map(([name]) => name),
      );
    });
  });

  describe('user-reader ownership boundary', () => {
    const ownerPreferences: UserPreferencesSnapshot = {
      userId: 'user-owner',
      email: 'owner@example.com',
      timezone: 'Asia/Dhaka',
      telegramChatId: null,
      emailNotificationEnabled: true,
      telegramNotificationEnabled: false,
      emailSenderMode: EmailSenderMode.SYSTEM,
    };

    const reader: UserReaderPort = new InMemoryUserReader(
      new Map([[ownerPreferences.userId, ownerPreferences]]),
    );

    it('returns the current owner snapshot on success', async () => {
      await expect(reader.getUserPreferences('user-owner')).resolves.toEqual(
        ownerPreferences,
      );
    });

    it('returns a 404-style failure without exposing a foreign resource', async () => {
      await expect(
        reader.getUserPreferences('user-foreign'),
      ).rejects.toMatchObject({
        message: 'USER_NOT_FOUND',
        statusCode: 404,
      });
    });
  });

  describe('provider success and failure paths', () => {
    const message: EmailDeliveryMessage = {
      recipient: 'recipient@example.com',
      subject: 'Reminder',
      text: 'Your event starts soon.',
      html: '<p>Your event starts soon.</p>',
    };

    const providerResult: ProviderResult = {
      provider: DeliveryProvider.SMTP,
      senderAddress: 'no-reply@example.com',
      providerMessageId: 'provider-message-1',
    };

    const sendReminder = jest.fn((): Promise<ProviderResult> =>
      Promise.resolve(providerResult),
    );

    const delivery: EmailDeliveryPort = {
      sendReminder,
      sendScheduledMessage: () => Promise.resolve(providerResult),
    };

    it('returns normalized provider metadata without a live provider call', async () => {
      await expect(
        delivery.sendReminder('user-owner', message),
      ).resolves.toEqual(providerResult);

      expect(sendReminder).toHaveBeenCalledWith('user-owner', message);
    });

    it('propagates a normalized provider failure', async () => {
      const providerError = new Error('DELIVERY_PROVIDER_ERROR');

      sendReminder.mockRejectedValueOnce(providerError);

      await expect(delivery.sendReminder('user-owner', message)).rejects.toBe(
        providerError,
      );
    });
  });

  describe('deterministic queue clock', () => {
    const fixedNow = new Date('2026-07-29T12:00:00.000Z');

    const dueItem: NotificationQueueItem = {
      id: 'notification-due',
      claimToken: 'claim-due',
      userId: 'user-owner',
      eventId: 'event-1',
      channel: NotificationChannel.EMAIL,
      scheduledAt: new Date('2026-07-29T11:59:00.000Z'),
      status: NotificationStatus.PENDING,
      retryCount: 0,
    };

    const futureItem: NotificationQueueItem = {
      ...dueItem,
      id: 'notification-future',
      claimToken: 'claim-future',
      scheduledAt: new Date('2026-07-29T12:01:00.000Z'),
    };

    it('claims only due pending work at the supplied UTC instant', async () => {
      const queue: NotificationQueuePort = new DeterministicNotificationQueue([
        futureItem,
        dueItem,
      ]);

      await expect(queue.claimDueBatch(10, fixedNow)).resolves.toEqual([
        dueItem,
      ]);
    });
  });
});
