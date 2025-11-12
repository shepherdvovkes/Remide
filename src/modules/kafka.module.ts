import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KafkaConfig } from '../config/kafka.config';
import { KafkaProducerService } from '../services/kafka-producer.service';
import { KafkaConsumerService } from '../services/kafka-consumer.service';
import { AuditController } from '../controllers/audit.controller';
import { AuditTrail } from '../entities/audit-trail.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AuditTrail])],
  controllers: [AuditController],
  providers: [KafkaConfig, KafkaProducerService, KafkaConsumerService],
  exports: [KafkaProducerService, KafkaConsumerService],
})
export class KafkaModule {}

