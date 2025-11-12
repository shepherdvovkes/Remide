import { Injectable, Logger } from '@nestjs/common';
import { KafkaProducerService, AuditEvent } from './kafka-producer.service';
import { AuditEventType, AuditSeverity } from '../entities/audit-trail.entity';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly kafkaProducer: KafkaProducerService) {}

  /**
   * Logs a transaction initiation event
   */
  async logTransactionInitiated(
    referenceId: string,
    originatorVasp: string,
    beneficiaryVasp: string,
    amount: number,
    currency: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      referenceId,
      eventType: AuditEventType.TRANSACTION_INITIATED,
      severity: AuditSeverity.INFO,
      description: `Transaction initiated: ${amount} ${currency}`,
      originatorVasp,
      beneficiaryVasp,
      metadata: {
        amount,
        currency,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a transaction validation event
   */
  async logTransactionValidated(
    transactionId: string,
    referenceId: string,
    validationsPassed: number,
    validationsWarnings: number,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.TRANSACTION_VALIDATED,
      severity: validationsWarnings > 0 ? AuditSeverity.WARNING : AuditSeverity.INFO,
      description: `Transaction validated: ${validationsPassed} passed, ${validationsWarnings} warnings`,
      metadata: {
        validationsPassed,
        validationsWarnings,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs an encryption event
   */
  async logEncryptionPerformed(
    transactionId: string,
    referenceId: string,
    keyId: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.ENCRYPTION_PERFORMED,
      severity: AuditSeverity.INFO,
      description: `Data encrypted using key: ${keyId}`,
      metadata: {
        keyId,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a decryption event
   */
  async logDecryptionPerformed(
    transactionId: string,
    referenceId: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.DECRYPTION_PERFORMED,
      severity: AuditSeverity.INFO,
      description: 'Response data decrypted',
      metadata,
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a transaction response event
   */
  async logTransactionResponded(
    transactionId: string,
    referenceId: string,
    responseStatus: string,
    respondingVasp: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.TRANSACTION_RESPONDED,
      severity: AuditSeverity.INFO,
      description: `Transaction response received: ${responseStatus}`,
      metadata: {
        responseStatus,
        respondingVasp,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a transaction completion event
   */
  async logTransactionCompleted(
    transactionId: string,
    referenceId: string,
    finalStatus: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.TRANSACTION_COMPLETED,
      severity: AuditSeverity.INFO,
      description: `Transaction completed with status: ${finalStatus}`,
      metadata: {
        finalStatus,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a transaction rejection event
   */
  async logTransactionRejected(
    transactionId: string,
    referenceId: string,
    reason: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.TRANSACTION_REJECTED,
      severity: AuditSeverity.WARNING,
      description: `Transaction rejected: ${reason}`,
      metadata: {
        reason,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a transaction failure event
   */
  async logTransactionFailed(
    transactionId: string,
    referenceId: string,
    error: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.TRANSACTION_FAILED,
      severity: AuditSeverity.ERROR,
      description: `Transaction failed: ${error}`,
      metadata: {
        error,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a policy validation event
   */
  async logPolicyValidation(
    transactionId: string,
    referenceId: string,
    validationType: string,
    result: string,
    reason?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.POLICY_VALIDATION,
      severity: result === 'failed' ? AuditSeverity.ERROR : AuditSeverity.INFO,
      description: `Policy validation ${validationType}: ${result}`,
      metadata: {
        validationType,
        result,
        reason,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs a data access event
   */
  async logDataAccessed(
    referenceId: string,
    actor: string,
    ipAddress?: string,
    userAgent?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      referenceId,
      eventType: AuditEventType.DATA_ACCESSED,
      severity: AuditSeverity.INFO,
      description: `Transaction data accessed by ${actor}`,
      actor,
      ipAddress,
      userAgent,
      metadata,
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Logs an error event
   */
  async logError(
    error: string,
    transactionId?: string,
    referenceId?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const event: AuditEvent = {
      transactionId,
      referenceId,
      eventType: AuditEventType.ERROR_OCCURRED,
      severity: AuditSeverity.ERROR,
      description: `Error occurred: ${error}`,
      metadata: {
        error,
        ...metadata,
      },
    };

    await this.sendAuditEvent(event);
  }

  /**
   * Sends an audit event via Kafka
   */
  private async sendAuditEvent(event: AuditEvent): Promise<void> {
    try {
      await this.kafkaProducer.sendAuditEvent(event);
      this.logger.debug(`Audit event logged: ${event.eventType}`);
    } catch (error) {
      this.logger.error(
        `Failed to send audit event: ${event.eventType}`,
        error.stack,
      );
      // Don't throw - we don't want audit failures to break business logic
    }
  }
}

