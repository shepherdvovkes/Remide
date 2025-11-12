import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class KafkaConfig {
  constructor(private configService: ConfigService) {}

  get clientId(): string {
    return this.configService.get<string>('KAFKA_CLIENT_ID', 'travel-rule-service');
  }

  get brokers(): string[] {
    const brokersString = this.configService.get<string>(
      'KAFKA_BROKERS',
      'localhost:9092',
    );
    return brokersString.split(',');
  }

  get groupId(): string {
    return this.configService.get<string>('KAFKA_GROUP_ID', 'travel-rule-consumer-group');
  }

  get topics() {
    return {
      auditTrail: this.configService.get<string>(
        'KAFKA_AUDIT_TRAIL_TOPIC',
        'travel-rule.audit-trail',
      ),
      transactions: this.configService.get<string>(
        'KAFKA_TRANSACTIONS_TOPIC',
        'travel-rule.transactions',
      ),
      policyValidations: this.configService.get<string>(
        'KAFKA_POLICY_VALIDATIONS_TOPIC',
        'travel-rule.policy-validations',
      ),
    };
  }

  get connectionTimeout(): number {
    return this.configService.get<number>('KAFKA_CONNECTION_TIMEOUT', 3000);
  }

  get requestTimeout(): number {
    return this.configService.get<number>('KAFKA_REQUEST_TIMEOUT', 30000);
  }

  get retry() {
    return {
      initialRetryTime: this.configService.get<number>(
        'KAFKA_INITIAL_RETRY_TIME',
        100,
      ),
      retries: this.configService.get<number>('KAFKA_RETRIES', 8),
      maxRetryTime: this.configService.get<number>(
        'KAFKA_MAX_RETRY_TIME',
        30000,
      ),
    };
  }
}

