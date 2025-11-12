import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TravelRuleController } from '../controllers/travel-rule.controller';
import { TravelRuleService } from '../services/travel-rule.service';
import { EncryptionService } from '../services/encryption.service';
import { PolicyValidationService } from '../services/policy-validation.service';
import { AuditService } from '../services/audit.service';
import { DefaultPolicyProvider } from '../services/default-policy-provider.service';
import { EncryptionConfig } from '../config/encryption.config';
import { Transaction } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';
import { KafkaModule } from './kafka.module';
import { IPolicyProvider } from '../interfaces/policy-provider.interface';
import { IEncryptionConfig } from '../config/encryption.config';
import { TransactionRepository } from '../repositories/transaction.repository';
import { TravelRuleDataRepository } from '../repositories/travel-rule-data.repository';
import { PolicyValidationRepository } from '../repositories/policy-validation.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction, TravelRuleData, PolicyValidation]),
    KafkaModule,
  ],
  controllers: [TravelRuleController],
  providers: [
    TravelRuleService,
    EncryptionService,
    PolicyValidationService,
    AuditService,
    // Configuration providers
    {
      provide: 'IEncryptionConfig',
      useClass: EncryptionConfig,
    },
    // Policy provider
    {
      provide: 'IPolicyProvider',
      useClass: DefaultPolicyProvider,
    },
    // Repository providers
    {
      provide: 'ITransactionRepository',
      useClass: TransactionRepository,
    },
    {
      provide: 'ITravelRuleDataRepository',
      useClass: TravelRuleDataRepository,
    },
    {
      provide: 'IPolicyValidationRepository',
      useClass: PolicyValidationRepository,
    },
  ],
  exports: [TravelRuleService],
})
export class TravelRuleModule {}

