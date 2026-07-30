import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';

import { GmailConnectionStatus } from '../../contracts';
import { UserEntity } from './user.entity';

@Entity({ name: 'gmail_connections' })
@Index('uq_gmail_connections_user', ['userId'], { unique: true })
@Index('uq_gmail_connections_google_account', ['googleAccountId'], {
  unique: true,
})
export class GmailConnectionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @OneToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_gmail_connections_user',
  })
  user!: Relation<UserEntity>;

  @Column({ name: 'google_account_id', type: 'varchar', length: 255 })
  googleAccountId!: string;

  @Column({ name: 'gmail_address', type: 'varchar', length: 320 })
  gmailAddress!: string;

  @Exclude()
  @Column({ name: 'encrypted_refresh_token', type: 'text', select: false })
  encryptedRefreshToken!: string;

  @Exclude()
  @Column({ name: 'token_iv', type: 'varchar', length: 32, select: false })
  tokenIv!: string;

  @Exclude()
  @Column({
    name: 'token_auth_tag',
    type: 'varchar',
    length: 32,
    select: false,
  })
  tokenAuthTag!: string;

  @Column({ name: 'encryption_key_id', type: 'varchar', length: 64 })
  encryptionKeyId!: string;

  @Column({ type: 'varchar', length: 1024 })
  scopes!: string;

  @Column({
    type: 'enum',
    enum: GmailConnectionStatus,
    enumName: 'gmail_connection_status_enum',
    default: GmailConnectionStatus.CONNECTED,
  })
  status!: GmailConnectionStatus;

  @Column({ name: 'connected_at', type: 'timestamptz' })
  connectedAt!: Date;

  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt!: Date | null;

  @Column({ name: 'last_error_at', type: 'timestamptz', nullable: true })
  lastErrorAt!: Date | null;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
