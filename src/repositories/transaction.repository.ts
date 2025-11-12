import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transaction } from '../entities/transaction.entity';
import { ITransactionRepository } from '../interfaces/repositories.interface';

/**
 * TypeORM implementation of Transaction Repository
 * Separates data access logic from business logic
 */
@Injectable()
export class TransactionRepository implements ITransactionRepository {
  constructor(
    @InjectRepository(Transaction)
    private readonly repository: Repository<Transaction>,
  ) {}

  async save(transaction: Transaction): Promise<Transaction> {
    return this.repository.save(transaction);
  }

  async findByReferenceId(referenceId: string): Promise<Transaction | null> {
    return this.repository.findOne({
      where: { referenceId },
      relations: ['travelRuleData', 'policyValidations'],
    });
  }
}

