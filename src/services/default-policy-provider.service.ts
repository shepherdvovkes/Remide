import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IPolicyProvider } from '../interfaces/policy-provider.interface';

/**
 * Default Policy Provider
 * Uses hardcoded/environment-based policy rules
 * Can be replaced with API-based or database-based implementation
 */
@Injectable()
export class DefaultPolicyProvider implements IPolicyProvider {
  private readonly sanctionedCountries: string[];
  private readonly highRiskAmount: number;
  private readonly reportingThreshold: number;

  constructor(private readonly configService: ConfigService) {
    // Load from environment or use defaults
    this.sanctionedCountries = this.configService
      .get<string>('SANCTIONED_COUNTRIES', 'KP,IR,SY,CU')
      .split(',')
      .map((c) => c.trim());

    this.highRiskAmount = this.configService.get<number>(
      'HIGH_RISK_AMOUNT',
      10000,
    );

    this.reportingThreshold = this.configService.get<number>(
      'REPORTING_THRESHOLD',
      1000,
    );
  }

  async getSanctionedCountries(): Promise<string[]> {
    return this.sanctionedCountries;
  }

  async getHighRiskThreshold(): Promise<number> {
    return this.highRiskAmount;
  }

  async getReportingThreshold(): Promise<number> {
    return this.reportingThreshold;
  }

  async isCountrySanctioned(countryCode: string): Promise<boolean> {
    return this.sanctionedCountries.includes(countryCode);
  }
}

