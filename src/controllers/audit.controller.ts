import {
  Controller,
  Get,
  Query,
  Param,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { KafkaConsumerService } from '../services/kafka-consumer.service';
import { AuditEventType } from '../entities/audit-trail.entity';

@Controller('audit')
export class AuditController {
  private readonly logger = new Logger(AuditController.name);

  constructor(private readonly kafkaConsumerService: KafkaConsumerService) {}

  /**
   * Get audit trail for a specific transaction by reference ID
   * GET /audit/transaction/:referenceId
   */
  @Get('transaction/:referenceId')
  @HttpCode(HttpStatus.OK)
  async getAuditTrailByReferenceId(@Param('referenceId') referenceId: string) {
    this.logger.log(`Fetching audit trail for transaction: ${referenceId}`);

    try {
      const auditTrail = await this.kafkaConsumerService.getAuditTrail(referenceId);

      return {
        referenceId,
        events: auditTrail,
        totalEvents: auditTrail.length,
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch audit trail for transaction: ${referenceId}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get audit trail by event type
   * GET /audit/events?type=transaction_initiated&limit=100
   */
  @Get('events')
  @HttpCode(HttpStatus.OK)
  async getAuditTrailByEventType(
    @Query('type') eventType?: AuditEventType,
    @Query('limit') limit?: number,
  ) {
    this.logger.log(`Fetching audit events: ${eventType || 'all'}`);

    try {
      const limitValue = limit ? parseInt(limit.toString()) : 100;

      if (eventType) {
        const auditTrail = await this.kafkaConsumerService.getAuditTrailByEventType(
          eventType,
          limitValue,
        );

        return {
          eventType,
          events: auditTrail,
          totalEvents: auditTrail.length,
          limit: limitValue,
        };
      }

      // Get recent events if no type specified
      const auditTrail = await this.kafkaConsumerService.getRecentAuditEvents(limitValue);

      return {
        events: auditTrail,
        totalEvents: auditTrail.length,
        limit: limitValue,
      };
    } catch (error) {
      this.logger.error(
        `Failed to fetch audit events: ${eventType || 'all'}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Get recent audit events
   * GET /audit/recent?limit=50
   */
  @Get('recent')
  @HttpCode(HttpStatus.OK)
  async getRecentAuditEvents(@Query('limit') limit?: number) {
    this.logger.log('Fetching recent audit events');

    try {
      const limitValue = limit ? parseInt(limit.toString()) : 100;
      const auditTrail = await this.kafkaConsumerService.getRecentAuditEvents(limitValue);

      return {
        events: auditTrail,
        totalEvents: auditTrail.length,
        limit: limitValue,
      };
    } catch (error) {
      this.logger.error('Failed to fetch recent audit events', error.stack);
      throw error;
    }
  }

  /**
   * Get available audit event types
   * GET /audit/event-types
   */
  @Get('event-types')
  @HttpCode(HttpStatus.OK)
  async getEventTypes() {
    return {
      eventTypes: Object.values(AuditEventType),
    };
  }
}

