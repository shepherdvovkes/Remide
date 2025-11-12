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

    const auditTrail = await this.kafkaConsumerService.getAuditTrail(referenceId);

    return {
      referenceId,
      events: auditTrail,
      totalEvents: auditTrail.length,
    };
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
  }

  /**
   * Get recent audit events
   * GET /audit/recent?limit=50
   */
  @Get('recent')
  @HttpCode(HttpStatus.OK)
  async getRecentAuditEvents(@Query('limit') limit?: number) {
    this.logger.log('Fetching recent audit events');

    const limitValue = limit ? parseInt(limit.toString()) : 100;
    const auditTrail = await this.kafkaConsumerService.getRecentAuditEvents(limitValue);

    return {
      events: auditTrail,
      totalEvents: auditTrail.length,
      limit: limitValue,
    };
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

