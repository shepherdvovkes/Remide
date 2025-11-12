import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Transaction } from './transaction.entity';

export enum ValidationResult {
  PASSED = 'passed',
  FAILED = 'failed',
  WARNING = 'warning',
}

export enum ValidationType {
  AMOUNT_LIMIT = 'amount_limit',
  COUNTRY_RESTRICTION = 'country_restriction',
  DATA_COMPLETENESS = 'data_completeness',
  SANCTIONS_CHECK = 'sanctions_check',
}

@Entity('policy_validations')
@Index(['transactionId'])
@Index(['validationType'])
@Index(['result'])
export class PolicyValidation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id' })
  transactionId: string;

  @ManyToOne(() => Transaction, (transaction) => transaction.policyValidations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction;

  @Column({
    type: 'enum',
    enum: ValidationType,
    name: 'validation_type',
  })
  validationType: ValidationType;

  @Column({
    type: 'enum',
    enum: ValidationResult,
  })
  result: ValidationResult;

  @Column({ type: 'text', nullable: true })
  reason: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

