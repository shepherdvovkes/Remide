import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PolicyValidation } from '../entities/policy-validation.entity';
import { IPolicyValidationRepository } from '../interfaces/repositories.interface';

/**
 * TypeORM implementation of Policy Validation Repository
 * Separates data access logic from business logic
 */
@Injectable()
export class PolicyValidationRepository implements IPolicyValidationRepository {
  constructor(
    @InjectRepository(PolicyValidation)
    private readonly repository: Repository<PolicyValidation>,
  ) {}

  async save(validation: PolicyValidation): Promise<PolicyValidation> {
    return this.repository.save(validation);
  }

  async saveMany(validations: PolicyValidation[]): Promise<PolicyValidation[]> {
    return this.repository.save(validations);
  }
}

