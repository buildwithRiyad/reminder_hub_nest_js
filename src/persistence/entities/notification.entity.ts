import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';

import {
  NotificationChannel,
  NotificationOccurrenceType,
  NotificationStatus,
} from '../../contracts';
import { EventEntity } from './event.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'notifications' })
@Check('ck_notifications_non_negative_retry_count', 'retry_count >= 0')
@Check(
  'ck_notifications_complete_claim',
  '(claim_token IS NULL AND claimed_at IS NULL AND claim_expires_at IS NULL) OR ' +
    '(claim_token IS NOT NULL AND claimed_at IS NOT NULL AND claim_expires_at IS NOT NULL AND claim_expires_at > claimed_at)',
)
@Index('idx_notifications_user_scheduled', ['userId', 'scheduledAt'])
@Index('idx_notifications_due_claim', [
  'status',
  'scheduledAt',
  'claimExpiresAt',
])
@Index(
  'uq_notifications_event_occurrence_channel_schedule',
  ['eventId', 'occurrenceType', 'occurrenceDate', 'channel', 'scheduledAt'],
  { unique: true },
)
@Index('uq_notifications_claim_token', ['claimToken'], {
  unique: true,
  where: '"claim_token" IS NOT NULL',
})
export class NotificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_notifications_user',
  })
  user!: Relation<UserEntity>;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @ManyToOne(() => EventEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'fk_notifications_event',
  })
  event!: Relation<EventEntity>;

  @Column({
    name: 'occurrence_type',
    type: 'enum',
    enum: NotificationOccurrenceType,
    enumName: 'notification_occurrence_type_enum',
    default: NotificationOccurrenceType.BASE,
  })
  occurrenceType!: NotificationOccurrenceType;

  @Column({ name: 'occurrence_date', type: 'date' })
  occurrenceDate!: string;

  @Column({
    type: 'enum',
    enum: NotificationChannel,
    enumName: 'notification_channel_enum',
  })
  channel!: NotificationChannel;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({
    type: 'enum',
    enum: NotificationStatus,
    enumName: 'notification_status_enum',
    default: NotificationStatus.PENDING,
  })
  status!: NotificationStatus;

  @Column({ name: 'retry_count', type: 'integer', default: 0 })
  retryCount!: number;

  @Column({ name: 'claim_token', type: 'uuid', nullable: true })
  claimToken!: string | null;

  @Column({ name: 'claimed_at', type: 'timestamptz', nullable: true })
  claimedAt!: Date | null;

  @Column({ name: 'claim_expires_at', type: 'timestamptz', nullable: true })
  claimExpiresAt!: Date | null;

  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt!: Date | null;
}
