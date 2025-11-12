import { Transaction } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';

/**
 * Transaction Repository Interface
 * Abstracts database operations for transactions
 */
export interface ITransactionRepository {
  save(transaction: Transaction): Promise<Transaction>;
  findByReferenceId(referenceId: string): Promise<Transaction | null>;
}

/**
 * Travel Rule Data Repository Interface
 * Abstracts database operations for travel rule data
 */
export interface ITravelRuleDataRepository {
  save(data: TravelRuleData): Promise<TravelRuleData>;
}

/**
 * Policy Validation Repository Interface
 * Abstracts database operations for policy validations
 */
export interface IPolicyValidationRepository {
  save(validation: PolicyValidation): Promise<PolicyValidation>;
  saveMany(validations: PolicyValidation[]): Promise<PolicyValidation[]>;
}

