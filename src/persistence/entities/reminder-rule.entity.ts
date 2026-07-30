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

import { ReminderType, ReminderUnit } from '../../contracts';
import { EventEntity } from './event.entity';
import { ReminderPatternEntity } from './reminder-pattern.entity';

@Entity({ name: 'reminder_rules' })
@Check(
  'ck_reminder_rules_single_parent',
  '(event_id IS NOT NULL AND pattern_id IS NULL) OR (event_id IS NULL AND pattern_id IS NOT NULL)',
)
@Check('ck_reminder_rules_non_negative_amount', 'amount >= 0')
@Index('idx_reminder_rules_event', ['eventId'])
@Index('idx_reminder_rules_pattern', ['patternId'])
@Index('uq_reminder_rules_event_tuple', ['eventId', 'amount', 'unit', 'type'], {
  unique: true,
  where: '"event_id" IS NOT NULL',
})
@Index(
  'uq_reminder_rules_pattern_tuple',
  ['patternId', 'amount', 'unit', 'type'],
  {
    unique: true,
    where: '"pattern_id" IS NOT NULL',
  },
)
export class ReminderRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'event_id', type: 'uuid', nullable: true })
  eventId!: string | null;

  @ManyToOne(() => EventEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'fk_reminder_rules_event',
  })
  event!: Relation<EventEntity> | null;

  @Column({ name: 'pattern_id', type: 'uuid', nullable: true })
  patternId!: string | null;

  @ManyToOne(() => ReminderPatternEntity, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'pattern_id',
    foreignKeyConstraintName: 'fk_reminder_rules_pattern',
  })
  pattern!: Relation<ReminderPatternEntity> | null;

  @Column({ type: 'integer' })
  amount!: number;

  @Column({
    type: 'enum',
    enum: ReminderUnit,
    enumName: 'reminder_unit_enum',
  })
  unit!: ReminderUnit;

  @Column({
    type: 'enum',
    enum: ReminderType,
    enumName: 'reminder_type_enum',
  })
  type!: ReminderType;
}
