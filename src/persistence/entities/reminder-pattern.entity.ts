import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';

import { ReminderRuleEntity } from './reminder-rule.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'reminder_patterns' })
@Index('uq_reminder_patterns_user_name', ['userId', 'name'], { unique: true })
export class ReminderPatternEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'fk_reminder_patterns_user',
  })
  user!: Relation<UserEntity>;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @OneToMany(() => ReminderRuleEntity, (rule) => rule.pattern)
  rules!: Relation<ReminderRuleEntity[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
