import 'reflect-metadata';

import { instanceToPlain } from 'class-transformer';
import { DataSource, type EntityMetadata, type EntityTarget } from 'typeorm';

import {
  DeliveryProvider,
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
} from '../../../../src/contracts';
import {
  EventEntity,
  GmailConnectionEntity,
  NotificationEntity,
  NotificationLogEntity,
  RecurringRuleEntity,
  ReminderPatternEntity,
  ReminderRuleEntity,
  ScheduledMessageEntity,
  UserEntity,
} from '../../../../src/persistence/entities';

const ENTITY_CLASSES = [
  UserEntity,
  GmailConnectionEntity,
  EventEntity,
  ReminderPatternEntity,
  ReminderRuleEntity,
  RecurringRuleEntity,
  NotificationEntity,
  ScheduledMessageEntity,
  NotificationLogEntity,
] as const;

class MetadataOnlyDataSource extends DataSource {
  buildEntityMetadatas(): Promise<void> {
    return this.buildMetadatas();
  }
}

describe('persistence entity metadata', () => {
  const dataSource = new MetadataOnlyDataSource({
    type: 'postgres',
    entities: [...ENTITY_CLASSES],
    synchronize: false,
  });

  beforeAll(async () => {
    await dataSource.buildEntityMetadatas();
  });

  function metadataFor(target: EntityTarget<object>): EntityMetadata {
    return dataSource.getMetadata(target);
  }

  function expectColumn(
    metadata: EntityMetadata,
    propertyName: string,
    expected: Readonly<{
      databaseName: string;
      type: string;
      nullable?: boolean;
      select?: boolean;
    }>,
  ): void {
    const column = metadata.findColumnWithPropertyName(propertyName);

    expect(column).toBeDefined();
    expect(column).toMatchObject({
      databaseName: expected.databaseName,
      type: expected.type,
      isNullable: expected.nullable ?? false,
      isSelect: expected.select ?? true,
    });
  }

  function expectNamedCheck(
    metadata: EntityMetadata,
    name: string,
    fragments: readonly string[],
  ): void {
    const check = metadata.checks.find((candidate) => candidate.name === name);

    expect(check).toBeDefined();
    for (const fragment of fragments) {
      expect(check?.expression).toContain(fragment);
    }
  }

  function expectIndex(
    metadata: EntityMetadata,
    name: string,
    properties: readonly string[],
    unique = false,
  ): void {
    const index = metadata.indices.find((candidate) => candidate.name === name);

    expect(index).toBeDefined();
    expect(index?.columns.map((column) => column.propertyName)).toEqual(
      properties,
    );
    expect(index?.isUnique).toBe(unique);
  }

  it('builds exactly one production table for every owned entity', () => {
    expect(dataSource.options.synchronize).toBe(false);
    expect(dataSource.entityMetadatas).toHaveLength(ENTITY_CLASSES.length);
    expect(
      ENTITY_CLASSES.map((entity) => metadataFor(entity).tableName),
    ).toEqual([
      'users',
      'gmail_connections',
      'events',
      'reminder_patterns',
      'reminder_rules',
      'recurring_rules',
      'notifications',
      'scheduled_messages',
      'notification_logs',
    ]);
  });

  it.each(ENTITY_CLASSES.map((entity) => [entity.name, entity] as const))(
    '%s uses a generated UUID primary key',
    (_entityName, entity) => {
      const metadata = metadataFor(entity);

      expect(metadata.primaryColumns).toHaveLength(1);
      expect(metadata.primaryColumns[0]).toMatchObject({
        propertyName: 'id',
        type: 'uuid',
        isGenerated: true,
        generationStrategy: 'uuid',
      });
    },
  );

  it('maps event local wall-clock fields separately and enables soft deletion', () => {
    const metadata = metadataFor(EventEntity);

    expectColumn(metadata, 'eventDate', {
      databaseName: 'event_date',
      type: 'date',
    });
    expectColumn(metadata, 'eventTime', {
      databaseName: 'event_time',
      type: 'time without time zone',
    });
    expectColumn(metadata, 'timezone', {
      databaseName: 'timezone',
      type: 'varchar',
    });
    expectColumn(metadata, 'deletedAt', {
      databaseName: 'deleted_at',
      type: 'timestamptz',
      nullable: true,
    });
    expect(metadata.deleteDateColumn?.propertyName).toBe('deletedAt');
    expect(metadata.findColumnWithPropertyName('status')?.enum).toEqual(
      Object.values(EventStatus),
    );
  });

  it.each([
    [
      'GmailConnectionEntity',
      'user',
      'fk_gmail_connections_user',
      GmailConnectionEntity,
    ],
    ['EventEntity', 'user', 'fk_events_user', EventEntity],
    [
      'ReminderPatternEntity',
      'user',
      'fk_reminder_patterns_user',
      ReminderPatternEntity,
    ],
    ['NotificationEntity', 'user', 'fk_notifications_user', NotificationEntity],
    [
      'ScheduledMessageEntity',
      'user',
      'fk_scheduled_messages_user',
      ScheduledMessageEntity,
    ],
  ] as const)(
    'enforces the user ownership foreign key for %s resources',
    (_entityName, relationName, foreignKeyName, resourceTarget) => {
      const ownerMetadata = metadataFor(UserEntity);
      const resourceMetadata = metadataFor(resourceTarget);
      const ownerRelation =
        resourceMetadata.findRelationWithPropertyPath(relationName);

      expect(
        resourceMetadata.findColumnWithPropertyName('userId'),
      ).toMatchObject({
        type: 'uuid',
        isNullable: false,
      });
      expect(ownerRelation).toMatchObject({
        inverseEntityMetadata: ownerMetadata,
        onDelete: 'CASCADE',
      });
      expect(
        ownerRelation?.foreignKeys.map((foreignKey) => foreignKey.name),
      ).toContain(foreignKeyName);
    },
  );

  it('stores Gmail authorization material only as non-selected encrypted fields', () => {
    const metadata = metadataFor(GmailConnectionEntity);

    expectColumn(metadata, 'encryptedRefreshToken', {
      databaseName: 'encrypted_refresh_token',
      type: 'text',
      select: false,
    });
    expectColumn(metadata, 'tokenIv', {
      databaseName: 'token_iv',
      type: 'varchar',
      select: false,
    });
    expectColumn(metadata, 'tokenAuthTag', {
      databaseName: 'token_auth_tag',
      type: 'varchar',
      select: false,
    });
    expect(metadata.findColumnWithPropertyName('status')?.enum).toEqual(
      Object.values(GmailConnectionStatus),
    );

    const connection = Object.assign(new GmailConnectionEntity(), {
      googleAccountId: 'google-account-id',
      gmailAddress: 'owner@example.com',
      encryptedRefreshToken: 'ciphertext',
      tokenIv: 'initialization-vector',
      tokenAuthTag: 'authentication-tag',
      encryptionKeyId: 'key-2026-07',
      scopes: 'https://www.googleapis.com/auth/gmail.send',
    });

    expect(instanceToPlain(connection)).toEqual({
      googleAccountId: 'google-account-id',
      gmailAddress: 'owner@example.com',
      encryptionKeyId: 'key-2026-07',
      scopes: 'https://www.googleapis.com/auth/gmail.send',
    });
  });

  it('rejects reminder rules without exactly one parent and prevents duplicate tuples', () => {
    const metadata = metadataFor(ReminderRuleEntity);

    expectNamedCheck(metadata, 'ck_reminder_rules_single_parent', [
      'event_id IS NOT NULL AND pattern_id IS NULL',
      'event_id IS NULL AND pattern_id IS NOT NULL',
    ]);
    expectNamedCheck(metadata, 'ck_reminder_rules_non_negative_amount', [
      'amount >= 0',
    ]);
    expect(metadata.findColumnWithPropertyName('eventId')?.isNullable).toBe(
      true,
    );
    expect(metadata.findColumnWithPropertyName('patternId')?.isNullable).toBe(
      true,
    );
    expect(metadata.findColumnWithPropertyName('unit')?.enum).toEqual(
      Object.values(ReminderUnit),
    );
    expect(metadata.findColumnWithPropertyName('type')?.enum).toEqual(
      Object.values(ReminderType),
    );
    expectIndex(
      metadata,
      'uq_reminder_rules_event_tuple',
      ['eventId', 'amount', 'unit', 'type'],
      true,
    );
    expectIndex(
      metadata,
      'uq_reminder_rules_pattern_tuple',
      ['patternId', 'amount', 'unit', 'type'],
      true,
    );
  });

  it('validates recurrence interval and local date range at the database boundary', () => {
    const metadata = metadataFor(RecurringRuleEntity);

    expectNamedCheck(metadata, 'ck_recurring_rules_positive_interval', [
      '"interval" > 0',
    ]);
    expectNamedCheck(metadata, 'ck_recurring_rules_valid_date_range', [
      'end_date IS NULL',
      'end_date >= start_date',
    ]);
    expect(metadata.findColumnWithPropertyName('frequency')?.enum).toEqual(
      Object.values(RecurrenceFrequency),
    );
    expectIndex(metadata, 'uq_recurring_rules_event', ['eventId'], true);
  });

  it('distinguishes base and recurring notification occurrences for idempotency', () => {
    const metadata = metadataFor(NotificationEntity);

    expectColumn(metadata, 'occurrenceType', {
      databaseName: 'occurrence_type',
      type: 'enum',
    });
    expectColumn(metadata, 'occurrenceDate', {
      databaseName: 'occurrence_date',
      type: 'date',
    });
    expect(metadata.findColumnWithPropertyName('occurrenceType')?.enum).toEqual(
      Object.values(NotificationOccurrenceType),
    );
    expect(metadata.findColumnWithPropertyName('channel')?.enum).toEqual(
      Object.values(NotificationChannel),
    );
    expect(metadata.findColumnWithPropertyName('status')?.enum).toEqual(
      Object.values(NotificationStatus),
    );
    expectIndex(
      metadata,
      'uq_notifications_event_occurrence_channel_schedule',
      ['eventId', 'occurrenceType', 'occurrenceDate', 'channel', 'scheduledAt'],
      true,
    );
  });

  it.each([
    [
      'NotificationEntity',
      NotificationEntity,
      'ck_notifications_complete_claim',
      'idx_notifications_due_claim',
    ],
    [
      'ScheduledMessageEntity',
      ScheduledMessageEntity,
      'ck_scheduled_messages_complete_claim',
      'idx_scheduled_messages_due_claim',
    ],
  ] as const)(
    'defines durable, expiring worker claims for %s',
    (_entityName, entity, claimCheckName, dueIndexName) => {
      const metadata = metadataFor(entity);

      expectColumn(metadata, 'claimToken', {
        databaseName: 'claim_token',
        type: 'uuid',
        nullable: true,
      });
      expectColumn(metadata, 'claimedAt', {
        databaseName: 'claimed_at',
        type: 'timestamptz',
        nullable: true,
      });
      expectColumn(metadata, 'claimExpiresAt', {
        databaseName: 'claim_expires_at',
        type: 'timestamptz',
        nullable: true,
      });
      expectColumn(metadata, 'retryCount', {
        databaseName: 'retry_count',
        type: 'integer',
      });
      expectNamedCheck(metadata, claimCheckName, [
        'claim_token IS NULL',
        'claim_token IS NOT NULL',
        'claim_expires_at > claimed_at',
      ]);
      expectIndex(metadata, dueIndexName, [
        'status',
        'scheduledAt',
        'claimExpiresAt',
      ]);
    },
  );

  it('allows each immutable delivery log to reference exactly one source', () => {
    const metadata = metadataFor(NotificationLogEntity);

    expectNamedCheck(metadata, 'ck_notification_logs_single_source', [
      'notification_id IS NOT NULL AND scheduled_message_id IS NULL',
      'notification_id IS NULL AND scheduled_message_id IS NOT NULL',
    ]);
    expect(metadata.findColumnWithPropertyName('channel')?.enum).toEqual(
      Object.values(NotificationChannel),
    );
    expect(metadata.findColumnWithPropertyName('status')?.enum).toEqual(
      Object.values(NotificationLogStatus),
    );
    expect(metadata.findColumnWithPropertyName('provider')?.enum).toEqual(
      Object.values(DeliveryProvider),
    );
    expect(metadata.updateDateColumn).toBeUndefined();
    expect(metadata.deleteDateColumn).toBeUndefined();
  });

  it('uses frozen enum defaults for user, queue, and sender behavior', () => {
    expect(
      metadataFor(UserEntity).findColumnWithPropertyName('emailSenderMode')
        ?.default,
    ).toBe(EmailSenderMode.SYSTEM);
    expect(
      metadataFor(NotificationEntity).findColumnWithPropertyName('status')
        ?.default,
    ).toBe(NotificationStatus.PENDING);
    expect(
      metadataFor(ScheduledMessageEntity).findColumnWithPropertyName('status')
        ?.default,
    ).toBe(ScheduledMessageStatus.PENDING);
  });
});
