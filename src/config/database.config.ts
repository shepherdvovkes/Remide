import { Injectable } from '@nestjs/common';
import { TypeOrmModuleOptions, TypeOrmOptionsFactory } from '@nestjs/typeorm';
import { Transaction } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';
import { AuditTrail } from '../entities/audit-trail.entity';

@Injectable()
export class DatabaseConfig implements TypeOrmOptionsFactory {
  createTypeOrmOptions(): TypeOrmModuleOptions {
    return {
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'travelrule',
      password: process.env.DB_PASSWORD || 'travelrule_password',
      database: process.env.DB_DATABASE || 'travelrule_db',
      entities: [Transaction, TravelRuleData, PolicyValidation, AuditTrail],
      synchronize: process.env.NODE_ENV === 'development',
      logging: process.env.NODE_ENV === 'development',
    };
  }
}

