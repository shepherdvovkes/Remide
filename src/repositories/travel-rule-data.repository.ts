import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { ITravelRuleDataRepository } from '../interfaces/repositories.interface';

/**
 * TypeORM implementation of Travel Rule Data Repository
 * Separates data access logic from business logic
 */
@Injectable()
export class TravelRuleDataRepository implements ITravelRuleDataRepository {
  constructor(
    @InjectRepository(TravelRuleData)
    private readonly repository: Repository<TravelRuleData>,
  ) {}

  async save(data: TravelRuleData): Promise<TravelRuleData> {
    return this.repository.save(data);
  }
}

