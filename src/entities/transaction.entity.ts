import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { TravelRuleData } from './travel-rule-data.entity';
import { PolicyValidation } from './policy-validation.entity';

export enum TransactionStatus {
  INITIATED = 'initiated',
  PENDING_VALIDATION = 'pending_validation',
  VALIDATED = 'validated',
  REJECTED = 'rejected',
  RESPONDED = 'responded',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity('transactions')
@Index(['referenceId'])
@Index(['status'])
@Index(['createdAt'])
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'reference_id', unique: true })
  @Index()
  referenceId: string;

  @Column({ name: 'originator_vasp' })
  originatorVasp: string;

  @Column({ name: 'beneficiary_vasp' })
  beneficiaryVasp: string;

  @Column('decimal', { precision: 20, scale: 8 })
  amount: number;

  @Column({ length: 10 })
  currency: string;

  @Column({
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.INITIATED,
  })
  status: TransactionStatus;

  @OneToMany(() => TravelRuleData, (travelRuleData) => travelRuleData.transaction)
  travelRuleData: TravelRuleData[];

  @OneToMany(() => PolicyValidation, (policyValidation) => policyValidation.transaction)
  policyValidations: PolicyValidation[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

