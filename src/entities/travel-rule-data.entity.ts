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

@Entity('travel_rule_data')
@Index(['transactionId'])
export class TravelRuleData {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'transaction_id' })
  transactionId: string;

  @ManyToOne(() => Transaction, (transaction) => transaction.travelRuleData, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction: Transaction;

  @Column({ type: 'text', name: 'encrypted_ivms_data' })
  encryptedIvmsData: string;

  @Column({ name: 'encryption_key_id', nullable: true })
  encryptionKeyId: string;

  @Column({ type: 'text', name: 'encryption_metadata', nullable: true })
  encryptionMetadata: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}

