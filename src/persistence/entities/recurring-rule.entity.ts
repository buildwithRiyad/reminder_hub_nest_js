import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';

import { RecurrenceFrequency } from '../../contracts';
import { EventEntity } from './event.entity';

@Entity({ name: 'recurring_rules' })
@Check('ck_recurring_rules_positive_interval', '"interval" > 0')
@Check(
  'ck_recurring_rules_valid_date_range',
  'end_date IS NULL OR end_date >= start_date',
)
@Index('uq_recurring_rules_event', ['eventId'], { unique: true })
export class RecurringRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @OneToOne(() => EventEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'fk_recurring_rules_event',
  })
  event!: Relation<EventEntity>;

  @Column({
    type: 'enum',
    enum: RecurrenceFrequency,
    enumName: 'recurrence_frequency_enum',
  })
  frequency!: RecurrenceFrequency;

  @Column({ type: 'integer', default: 1 })
  interval!: number;

  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate!: string | null;
}
