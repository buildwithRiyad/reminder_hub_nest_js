import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';

import { EventStatus } from '../../contracts';
import { UserEntity } from './user.entity';

@Entity({ name: 'events' })
@Index('idx_events_user_date', ['userId', 'eventDate'])
@Index('idx_events_user_status', ['userId', 'status'])
export class EventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'fk_events_user' })
  user!: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 160 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'event_date', type: 'date' })
  eventDate!: string;

  @Column({
    name: 'event_time',
    type: 'time without time zone',
    default: '09:00:00',
  })
  eventTime!: string;

  @Column({ type: 'varchar', length: 64 })
  timezone!: string;

  @Column({ type: 'varchar', length: 80 })
  category!: string;

  @Column({
    type: 'enum',
    enum: EventStatus,
    enumName: 'event_status_enum',
    default: EventStatus.ACTIVE,
  })
  status!: EventStatus;

  @Column({ name: 'is_recurring', type: 'boolean', default: false })
  isRecurring!: boolean;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
