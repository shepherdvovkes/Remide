import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Kafka, Producer, ProducerRecord, RecordMetadata } from 'kafkajs';
import { KafkaConfig } from '../config/kafka.config';
import { AuditEventType, AuditSeverity } from '../entities/audit-trail.entity';

export interface AuditEvent {
  transactionId?: string;
  referenceId?: string;
  eventType: AuditEventType;
  severity?: AuditSeverity;
  description: string;
  actor?: string;
  originatorVasp?: string;
  beneficiaryVasp?: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  constructor(private readonly kafkaConfig: KafkaConfig) {
    this.kafka = new Kafka({
      clientId: this.kafkaConfig.clientId,
      brokers: this.kafkaConfig.brokers,
      connectionTimeout: this.kafkaConfig.connectionTimeout,
      requestTimeout: this.kafkaConfig.requestTimeout,
      retry: this.kafkaConfig.retry,
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000,
    });
  }

  async onModuleInit() {
    try {
      await this.connect();
    } catch (error) {
      this.logger.error(
        'Failed to initialize Kafka producer. Application will continue but audit events may not be sent.',
        error.stack,
      );
      // Don't throw - allow app to start even if Kafka is unavailable
    }
  }

  async onModuleDestroy() {
    try {
      await this.disconnect();
    } catch (error) {
      this.logger.error('Error during Kafka producer shutdown', error.stack);
      // Don't throw during shutdown
    }
  }

  private async connect() {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.log('Kafka producer connected successfully');
    } catch (error) {
      this.isConnected = false;
      this.logger.error('Failed to connect Kafka producer', error.stack);
      throw error;
    }
  }

  private async disconnect() {
    if (this.isConnected) {
      try {
        await this.producer.disconnect();
        this.isConnected = false;
        this.logger.log('Kafka producer disconnected');
      } catch (error) {
        this.logger.error('Error disconnecting Kafka producer', error.stack);
      }
    }
  }

  /**
   * Sends an audit event to Kafka
   */
  async sendAuditEvent(event: AuditEvent): Promise<RecordMetadata[]> {
    if (!this.isConnected) {
      this.logger.warn('Kafka producer not connected, attempting to reconnect...');
      try {
        await this.connect();
      } catch (error) {
        this.logger.error('Failed to reconnect Kafka producer', error.stack);
        throw error;
      }
    }

    const topic = this.kafkaConfig.topics.auditTrail;
    const timestamp = Date.now();

    const message = {
      key: event.referenceId || event.transactionId || undefined,
      value: JSON.stringify({
        ...event,
        timestamp,
        service: 'travel-rule-api',
      }),
      timestamp: timestamp.toString(),
    };

    try {
      const result = await this.producer.send({
        topic,
        messages: [message],
      });

      this.logger.debug(
        `Audit event sent: ${event.eventType} [${topic}:${result[0].partition}:${result[0].offset}]`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to send audit event: ${event.eventType}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Sends a transaction event to Kafka
   */
  async sendTransactionEvent(
    referenceId: string,
    eventType: string,
    data: Record<string, any>,
  ): Promise<RecordMetadata[]> {
    if (!this.isConnected) {
      this.logger.warn('Kafka producer not connected, attempting to reconnect...');
      try {
        await this.connect();
      } catch (error) {
        this.logger.error('Failed to reconnect Kafka producer', error.stack);
        throw error;
      }
    }

    const topic = this.kafkaConfig.topics.transactions;
    const timestamp = Date.now();

    const message = {
      key: referenceId,
      value: JSON.stringify({
        referenceId,
        eventType,
        data,
        timestamp,
        service: 'travel-rule-api',
      }),
      timestamp: timestamp.toString(),
    };

    try {
      const result = await this.producer.send({
        topic,
        messages: [message],
      });

      this.logger.debug(
        `Transaction event sent: ${eventType} [${topic}:${result[0].partition}:${result[0].offset}]`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to send transaction event: ${eventType}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Sends a policy validation event to Kafka
   */
  async sendPolicyValidationEvent(
    transactionId: string,
    validationType: string,
    result: string,
    metadata?: Record<string, any>,
  ): Promise<RecordMetadata[]> {
    if (!this.isConnected) {
      this.logger.warn('Kafka producer not connected, attempting to reconnect...');
      try {
        await this.connect();
      } catch (error) {
        this.logger.error('Failed to reconnect Kafka producer', error.stack);
        throw error;
      }
    }

    const topic = this.kafkaConfig.topics.policyValidations;
    const timestamp = Date.now();

    const message = {
      key: transactionId,
      value: JSON.stringify({
        transactionId,
        validationType,
        result,
        metadata,
        timestamp,
        service: 'travel-rule-api',
      }),
      timestamp: timestamp.toString(),
    };

    try {
      const result = await this.producer.send({
        topic,
        messages: [message],
      });

      this.logger.debug(
        `Policy validation event sent: ${validationType} [${topic}:${result[0].partition}:${result[0].offset}]`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to send policy validation event: ${validationType}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Sends multiple messages in a batch
   */
  async sendBatch(records: ProducerRecord[]): Promise<RecordMetadata[][]> {
    if (!this.isConnected) {
      this.logger.warn('Kafka producer not connected, attempting to reconnect...');
      try {
        await this.connect();
      } catch (error) {
        this.logger.error('Failed to reconnect Kafka producer', error.stack);
        throw error;
      }
    }

    try {
      const results = await Promise.all(
        records.map((record) => this.producer.send(record)),
      );

      this.logger.debug(`Batch of ${records.length} messages sent successfully`);

      return results;
    } catch (error) {
      this.logger.error('Failed to send batch messages', error.stack);
      throw error;
    }
  }
}

