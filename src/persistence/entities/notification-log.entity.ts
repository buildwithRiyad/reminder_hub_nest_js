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
  DeliveryProvider,
  NotificationChannel,
  NotificationLogStatus,
} from '../../contracts';
import { NotificationEntity } from './notification.entity';
import { ScheduledMessageEntity } from './scheduled-message.entity';

@Entity({ name: 'notification_logs' })
@Check(
  'ck_notification_logs_single_source',
  '(notification_id IS NOT NULL AND scheduled_message_id IS NULL) OR ' +
    '(notification_id IS NULL AND scheduled_message_id IS NOT NULL)',
)
@Index('idx_notification_logs_notification', ['notificationId'])
@Index('idx_notification_logs_scheduled_message', ['scheduledMessageId'])
export class NotificationLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'notification_id', type: 'uuid', nullable: true })
  notificationId!: string | null;

  @ManyToOne(() => NotificationEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'notification_id',
    foreignKeyConstraintName: 'fk_notification_logs_notification',
  })
  notification!: Relation<NotificationEntity> | null;

  @Column({ name: 'scheduled_message_id', type: 'uuid', nullable: true })
  scheduledMessageId!: string | null;

  @ManyToOne(() => ScheduledMessageEntity, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'scheduled_message_id',
    foreignKeyConstraintName: 'fk_notification_logs_scheduled_message',
  })
  scheduledMessage!: Relation<ScheduledMessageEntity> | null;

  @Column({
    type: 'enum',
    enum: NotificationChannel,
    enumName: 'notification_channel_enum',
  })
  channel!: NotificationChannel;

  @Column({
    type: 'enum',
    enum: NotificationLogStatus,
    enumName: 'notification_log_status_enum',
  })
  status!: NotificationLogStatus;

  @Column({
    name: 'error_message',
    type: 'varchar',
    length: 2000,
    nullable: true,
  })
  errorMessage!: string | null;

  @Column({
    type: 'enum',
    enum: DeliveryProvider,
    enumName: 'delivery_provider_enum',
    nullable: true,
  })
  provider!: DeliveryProvider | null;

  @Column({
    name: 'sender_address',
    type: 'varchar',
    length: 320,
    nullable: true,
  })
  senderAddress!: string | null;

  @Column({
    name: 'provider_message_id',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  providerMessageId!: string | null;

  @Column({ name: 'sent_at', type: 'timestamptz' })
  sentAt!: Date;
}
