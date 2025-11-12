import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TravelRuleController } from '../controllers/travel-rule.controller';
import { TravelRuleService } from '../services/travel-rule.service';
import { EncryptionService } from '../services/encryption.service';
import { PolicyValidationService } from '../services/policy-validation.service';
import { Transaction } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Transaction, TravelRuleData, PolicyValidation])],
  controllers: [TravelRuleController],
  providers: [TravelRuleService, EncryptionService, PolicyValidationService],
  exports: [TravelRuleService],
})
export class TravelRuleModule {}

