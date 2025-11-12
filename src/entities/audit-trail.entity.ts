import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum AuditEventType {
  TRANSACTION_INITIATED = 'transaction_initiated',
  TRANSACTION_VALIDATED = 'transaction_validated',
  TRANSACTION_ENCRYPTED = 'transaction_encrypted',
  TRANSACTION_RESPONDED = 'transaction_responded',
  TRANSACTION_COMPLETED = 'transaction_completed',
  TRANSACTION_REJECTED = 'transaction_rejected',
  TRANSACTION_FAILED = 'transaction_failed',
  POLICY_VALIDATION = 'policy_validation',
  ENCRYPTION_PERFORMED = 'encryption_performed',
  DECRYPTION_PERFORMED = 'decryption_performed',
  DATA_ACCESSED = 'data_accessed',
  ERROR_OCCURRED = 'error_occurred',
}

export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

@Entity('audit_trail')
@Index(['transactionId', 'eventType'])
@Index(['createdAt'])
@Index(['eventType', 'severity'])
export class AuditTrail {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id', nullable: true })
  @Index()
  transactionId: string;

  @Column({ name: 'reference_id', nullable: true })
  @Index()
  referenceId: string;

  @Column({
    name: 'event_type',
    type: 'enum',
    enum: AuditEventType,
  })
  eventType: AuditEventType;

  @Column({
    name: 'severity',
    type: 'enum',
    enum: AuditSeverity,
    default: AuditSeverity.INFO,
  })
  severity: AuditSeverity;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'actor', nullable: true })
  actor: string;

  @Column({ name: 'originator_vasp', nullable: true })
  originatorVasp: string;

  @Column({ name: 'beneficiary_vasp', nullable: true })
  beneficiaryVasp: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress: string;

  @Column({ name: 'user_agent', nullable: true })
  userAgent: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({ name: 'kafka_offset', type: 'bigint', nullable: true })
  kafkaOffset: string;

  @Column({ name: 'kafka_partition', nullable: true })
  kafkaPartition: number;

  @Column({ name: 'kafka_topic', nullable: true })
  kafkaTopic: string;
}

