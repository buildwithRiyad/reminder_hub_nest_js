import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';

import { NotificationChannel, ScheduledMessageStatus } from '../../contracts';
import { UserEntity } from './user.entity';

@Entity({ name: 'scheduled_messages' })
@Check('ck_scheduled_messages_non_negative_retry_count', 'retry_count >= 0')
@Check(
  'ck_scheduled_messages_complete_claim',
  '(claim_token IS NULL AND claimed_at IS NULL AND claim_expires_at IS NULL) OR ' +
    '(claim_token IS NOT NULL AND claimed_at IS NOT NULL AND claim_expires_at IS NOT NULL AND claim_expires_at > claimed_at)',
)
@Index('idx_scheduled_messages_user_scheduled', ['userId', 'scheduledAt'])
@Index('idx_scheduled_messages_due_claim', [
  'status',
  'scheduledAt',
  'claimExpiresAt',
])
@Index('uq_scheduled_messages_claim_token', ['claimToken'], {
  unique: true,
  where: '"claim_token" IS NOT NULL',
})
export class ScheduledMessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_scheduled_messages_user',
  })
  user!: Relation<UserEntity>;

  @Column({
    type: 'enum',
    enum: NotificationChannel,
    enumName: 'notification_channel_enum',
  })
  channel!: NotificationChannel;

  @Column({ type: 'varchar', length: 320 })
  recipient!: string;

  @Column({ type: 'text' })
  message!: string;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({
    type: 'enum',
    enum: ScheduledMessageStatus,
    enumName: 'scheduled_message_status_enum',
    default: ScheduledMessageStatus.PENDING,
  })
  status!: ScheduledMessageStatus;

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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
