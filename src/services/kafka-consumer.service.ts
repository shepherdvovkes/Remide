import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { KafkaConfig } from '../config/kafka.config';
import { AuditTrail, AuditEventType, AuditSeverity } from '../entities/audit-trail.entity';

@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private kafka: Kafka;
  private consumer: Consumer;
  private isConnected = false;

  constructor(
    private readonly kafkaConfig: KafkaConfig,
    @InjectRepository(AuditTrail)
    private readonly auditTrailRepository: Repository<AuditTrail>,
  ) {
    this.kafka = new Kafka({
      clientId: this.kafkaConfig.clientId,
      brokers: this.kafkaConfig.brokers,
      connectionTimeout: this.kafkaConfig.connectionTimeout,
      requestTimeout: this.kafkaConfig.requestTimeout,
      retry: this.kafkaConfig.retry,
    });

    this.consumer = this.kafka.consumer({
      groupId: this.kafkaConfig.groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  async onModuleInit() {
    try {
      await this.connect();
      await this.subscribe();
      await this.startConsuming();
    } catch (error) {
      this.logger.error(
        'Failed to initialize Kafka consumer. Application will continue but audit events will not be stored.',
        error.stack,
      );
      // Don't throw - allow app to start even if Kafka is unavailable
    }
  }

  async onModuleDestroy() {
    try {
      await this.disconnect();
    } catch (error) {
      this.logger.error('Error during Kafka consumer shutdown', error.stack);
      // Don't throw during shutdown
    }
  }

  private async connect() {
    try {
      await this.consumer.connect();
      this.isConnected = true;
      this.logger.log('Kafka consumer connected successfully');
    } catch (error) {
      this.isConnected = false;
      this.logger.error('Failed to connect Kafka consumer', error.stack);
      throw error;
    }
  }

  private async subscribe() {
    try {
      // Subscribe to audit trail topic
      await this.consumer.subscribe({
        topic: this.kafkaConfig.topics.auditTrail,
        fromBeginning: false,
      });

      this.logger.log(
        `Subscribed to Kafka topic: ${this.kafkaConfig.topics.auditTrail}`,
      );
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka topics', error.stack);
      throw error;
    }
  }

  private async startConsuming() {
    try {
      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleMessage(payload);
        },
      });

      this.logger.log('Kafka consumer started consuming messages');
    } catch (error) {
      this.logger.error('Failed to start consuming messages', error.stack);
      throw error;
    }
  }

  private async disconnect() {
    if (this.isConnected) {
      try {
        await this.consumer.disconnect();
        this.isConnected = false;
        this.logger.log('Kafka consumer disconnected');
      } catch (error) {
        this.logger.error('Error disconnecting Kafka consumer', error.stack);
      }
    }
  }

  /**
   * Handles incoming Kafka messages
   */
  private async handleMessage(payload: EachMessagePayload) {
    const { topic, partition, message } = payload;

    try {
      const value = message.value?.toString();
      if (!value) {
        this.logger.warn('Received empty message');
        return;
      }

      const data = JSON.parse(value);

      // Process audit trail events
      if (topic === this.kafkaConfig.topics.auditTrail) {
        await this.processAuditEvent(data, partition, message.offset);
      }

      this.logger.debug(
        `Processed message from topic: ${topic}, partition: ${partition}, offset: ${message.offset}`,
      );
    } catch (error) {
      this.logger.error(
        `Error processing message from topic: ${topic}, partition: ${partition}, offset: ${message.offset}`,
        error.stack,
      );
    }
  }

  /**
   * Processes and stores audit events in the database
   */
  private async processAuditEvent(
    data: any,
    partition: number,
    offset: string,
  ): Promise<void> {
    try {
      const auditTrail = this.auditTrailRepository.create({
        transactionId: data.transactionId,
        referenceId: data.referenceId,
        eventType: data.eventType as AuditEventType,
        severity: (data.severity as AuditSeverity) || AuditSeverity.INFO,
        description: data.description,
        actor: data.actor,
        originatorVasp: data.originatorVasp,
        beneficiaryVasp: data.beneficiaryVasp,
        metadata: data.metadata,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        kafkaOffset: offset,
        kafkaPartition: partition,
        kafkaTopic: this.kafkaConfig.topics.auditTrail,
      });

      await this.auditTrailRepository.save(auditTrail);

      this.logger.debug(
        `Audit event stored: ${data.eventType} (offset: ${offset})`,
      );
    } catch (error) {
      this.logger.error('Failed to store audit event', error.stack);
      throw error;
    }
  }

  /**
   * Gets audit trail for a specific transaction
   */
  async getAuditTrail(referenceId: string): Promise<AuditTrail[]> {
    return this.auditTrailRepository.find({
      where: { referenceId },
      order: { createdAt: 'ASC' },
    });
  }

  /**
   * Gets audit trail by transaction ID
   */
  async getAuditTrailByTransactionId(transactionId: string): Promise<AuditTrail[]> {
    return this.auditTrailRepository.find({
      where: { transactionId },
      order: { createdAt: 'ASC' },
    });
  }

  /**
   * Gets audit trail filtered by event type
   */
  async getAuditTrailByEventType(
    eventType: AuditEventType,
    limit: number = 100,
  ): Promise<AuditTrail[]> {
    return this.auditTrailRepository.find({
      where: { eventType },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  /**
   * Gets recent audit events
   */
  async getRecentAuditEvents(limit: number = 100): Promise<AuditTrail[]> {
    return this.auditTrailRepository.find({
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }
}

