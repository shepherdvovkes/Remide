import { Injectable, Logger, Inject } from '@nestjs/common';
import { IVMSData } from '../interfaces/ivms-101.interface';
import {
  ValidationType,
  ValidationResult,
} from '../entities/policy-validation.entity';
import { IPolicyProvider } from '../interfaces/policy-provider.interface';

export interface ValidationResultDetail {
  validationType: ValidationType;
  result: ValidationResult;
  reason?: string;
  metadata?: Record<string, any>;
}

@Injectable()
export class PolicyValidationService {
  private readonly logger = new Logger(PolicyValidationService.name);

  constructor(@Inject('IPolicyProvider') private readonly policyProvider: IPolicyProvider) {
    this.logger.log('PolicyValidationService initialized with policy provider');
  }

  /**
   * Validates IVMS-101 data against all policy rules
   * @param ivmsData - The IVMS data to validate
   * @returns Array of validation results
   */
  async validateAll(ivmsData: IVMSData): Promise<ValidationResultDetail[]> {
    this.logger.log('Starting comprehensive policy validation');

    const results: ValidationResultDetail[] = [];

    // Run all validations
    results.push(await this.validateAmountLimits(ivmsData));
    results.push(...(await this.validateCountryRestrictions(ivmsData)));
    results.push(this.validateDataCompleteness(ivmsData));

    const failedCount = results.filter((r) => r.result === ValidationResult.FAILED).length;
    const warningCount = results.filter((r) => r.result === ValidationResult.WARNING).length;

    this.logger.log(
      `Validation complete: ${failedCount} failed, ${warningCount} warnings, ${results.length - failedCount - warningCount} passed`,
    );

    return results;
  }

  /**
   * Validates transaction amount against limits
   */
  private async validateAmountLimits(ivmsData: IVMSData): Promise<ValidationResultDetail> {
    const { transaction } = ivmsData;
    const amount = transaction.amount;

    if (amount <= 0) {
      return {
        validationType: ValidationType.AMOUNT_LIMIT,
        result: ValidationResult.FAILED,
        reason: 'Transaction amount must be greater than zero',
        metadata: { amount },
      };
    }

    const highRiskThreshold = await this.policyProvider.getHighRiskThreshold();
    const reportingThreshold = await this.policyProvider.getReportingThreshold();

    if (amount >= highRiskThreshold) {
      return {
        validationType: ValidationType.AMOUNT_LIMIT,
        result: ValidationResult.WARNING,
        reason: `High-risk transaction: amount exceeds ${highRiskThreshold} ${transaction.currency}`,
        metadata: {
          amount,
          threshold: highRiskThreshold,
          requiresEnhancedDueDiligence: true,
        },
      };
    }

    if (amount >= reportingThreshold) {
      return {
        validationType: ValidationType.AMOUNT_LIMIT,
        result: ValidationResult.WARNING,
        reason: `Transaction exceeds reporting threshold of ${reportingThreshold} ${transaction.currency}`,
        metadata: {
          amount,
          threshold: reportingThreshold,
          requiresReporting: true,
        },
      };
    }

    return {
      validationType: ValidationType.AMOUNT_LIMIT,
      result: ValidationResult.PASSED,
      reason: 'Amount within acceptable limits',
      metadata: { amount },
    };
  }

  /**
   * Validates countries against sanctions lists
   */
  private async validateCountryRestrictions(ivmsData: IVMSData): Promise<ValidationResultDetail[]> {
    const results: ValidationResultDetail[] = [];
    const { originator, beneficiary } = ivmsData;

    // Check originator country
    if (await this.policyProvider.isCountrySanctioned(originator.country)) {
      results.push({
        validationType: ValidationType.COUNTRY_RESTRICTION,
        result: ValidationResult.FAILED,
        reason: `Originator country ${originator.country} is sanctioned`,
        metadata: {
          country: originator.country,
          party: 'originator',
        },
      });
    }

    // Check beneficiary country
    if (await this.policyProvider.isCountrySanctioned(beneficiary.country)) {
      results.push({
        validationType: ValidationType.COUNTRY_RESTRICTION,
        result: ValidationResult.FAILED,
        reason: `Beneficiary country ${beneficiary.country} is sanctioned`,
        metadata: {
          country: beneficiary.country,
          party: 'beneficiary',
        },
      });
    }

    // Check originator address country
    if (
      originator.address.country &&
      (await this.policyProvider.isCountrySanctioned(originator.address.country))
    ) {
      results.push({
        validationType: ValidationType.SANCTIONS_CHECK,
        result: ValidationResult.FAILED,
        reason: `Originator address country ${originator.address.country} is sanctioned`,
        metadata: {
          country: originator.address.country,
          party: 'originator_address',
        },
      });
    }

    // Check beneficiary address country
    if (
      beneficiary.address.country &&
      (await this.policyProvider.isCountrySanctioned(beneficiary.address.country))
    ) {
      results.push({
        validationType: ValidationType.SANCTIONS_CHECK,
        result: ValidationResult.FAILED,
        reason: `Beneficiary address country ${beneficiary.address.country} is sanctioned`,
        metadata: {
          country: beneficiary.address.country,
          party: 'beneficiary_address',
        },
      });
    }

    // If no restrictions found, add passed result
    if (results.length === 0) {
      results.push({
        validationType: ValidationType.COUNTRY_RESTRICTION,
        result: ValidationResult.PASSED,
        reason: 'No country restrictions found',
      });
    }

    return results;
  }

  /**
   * Validates completeness of IVMS-101 data
   */
  private validateDataCompleteness(ivmsData: IVMSData): ValidationResultDetail {
    const missingFields: string[] = [];

    // Check originator
    if (!ivmsData.originator.name) missingFields.push('originator.name');
    if (!ivmsData.originator.accountNumber) missingFields.push('originator.accountNumber');
    if (!ivmsData.originator.country) missingFields.push('originator.country');
    if (!ivmsData.originator.address?.addressLine?.length)
      missingFields.push('originator.address.addressLine');
    if (!ivmsData.originator.address?.city) missingFields.push('originator.address.city');
    if (!ivmsData.originator.address?.country) missingFields.push('originator.address.country');

    // Check beneficiary
    if (!ivmsData.beneficiary.name) missingFields.push('beneficiary.name');
    if (!ivmsData.beneficiary.accountNumber) missingFields.push('beneficiary.accountNumber');
    if (!ivmsData.beneficiary.country) missingFields.push('beneficiary.country');
    if (!ivmsData.beneficiary.address?.addressLine?.length)
      missingFields.push('beneficiary.address.addressLine');
    if (!ivmsData.beneficiary.address?.city) missingFields.push('beneficiary.address.city');
    if (!ivmsData.beneficiary.address?.country) missingFields.push('beneficiary.address.country');

    // Check transaction
    if (!ivmsData.transaction.amount) missingFields.push('transaction.amount');
    if (!ivmsData.transaction.currency) missingFields.push('transaction.currency');
    if (!ivmsData.transaction.timestamp) missingFields.push('transaction.timestamp');

    if (missingFields.length > 0) {
      return {
        validationType: ValidationType.DATA_COMPLETENESS,
        result: ValidationResult.FAILED,
        reason: `Missing required fields: ${missingFields.join(', ')}`,
        metadata: { missingFields },
      };
    }

    // Check for optional but recommended fields
    const missingRecommended: string[] = [];
    if (!ivmsData.originator.nationalIdentification)
      missingRecommended.push('originator.nationalIdentification');
    if (!ivmsData.beneficiary.nationalIdentification)
      missingRecommended.push('beneficiary.nationalIdentification');
    if (!ivmsData.transaction.purpose) missingRecommended.push('transaction.purpose');

    if (missingRecommended.length > 0) {
      return {
        validationType: ValidationType.DATA_COMPLETENESS,
        result: ValidationResult.WARNING,
        reason: `Missing recommended fields: ${missingRecommended.join(', ')}`,
        metadata: { missingRecommended },
      };
    }

    return {
      validationType: ValidationType.DATA_COMPLETENESS,
      result: ValidationResult.PASSED,
      reason: 'All required and recommended fields present',
    };
  }

  /**
   * Checks if validation results contain any failures
   */
  hasFailures(results: ValidationResultDetail[]): boolean {
    return results.some((r) => r.result === ValidationResult.FAILED);
  }

  /**
   * Gets all failed validations
   */
  getFailures(results: ValidationResultDetail[]): ValidationResultDetail[] {
    return results.filter((r) => r.result === ValidationResult.FAILED);
  }

  /**
   * Gets all warnings
   */
  getWarnings(results: ValidationResultDetail[]): ValidationResultDetail[] {
    return results.filter((r) => r.result === ValidationResult.WARNING);
  }
}

