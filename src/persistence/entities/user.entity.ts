import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { EmailSenderMode } from '../../contracts';

@Entity({ name: 'users' })
@Index('uq_users_google_id', ['googleId'], { unique: true })
@Index('uq_users_email', ['email'], { unique: true })
@Index('uq_users_telegram_chat_id', ['telegramChatId'], {
  unique: true,
  where: '"telegram_chat_id" IS NOT NULL',
})
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'google_id', type: 'varchar', length: 255 })
  googleId!: string;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'varchar', length: 320 })
  email!: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  avatar!: string | null;

  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone!: string;

  @Column({
    name: 'telegram_chat_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  telegramChatId!: string | null;

  @Column({
    name: 'email_notification_enabled',
    type: 'boolean',
    default: true,
  })
  emailNotificationEnabled!: boolean;

  @Column({
    name: 'telegram_notification_enabled',
    type: 'boolean',
    default: false,
  })
  telegramNotificationEnabled!: boolean;

  @Column({
    name: 'email_sender_mode',
    type: 'enum',
    enum: EmailSenderMode,
    enumName: 'email_sender_mode_enum',
    default: EmailSenderMode.SYSTEM,
  })
  emailSenderMode!: EmailSenderMode;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
