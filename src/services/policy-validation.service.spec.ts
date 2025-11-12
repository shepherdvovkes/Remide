import { Test, TestingModule } from '@nestjs/testing';
import { PolicyValidationService } from './policy-validation.service';
import { IVMSData } from '../interfaces/ivms-101.interface';
import { ValidationType, ValidationResult } from '../entities/policy-validation.entity';

describe('PolicyValidationService', () => {
  let service: PolicyValidationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PolicyValidationService],
    }).compile();

    service = module.get<PolicyValidationService>(PolicyValidationService);
  });

  const createValidIVMSData = (): IVMSData => ({
    originator: {
      name: 'John Doe',
      address: {
        addressLine: ['123 Main St'],
        city: 'New York',
        country: 'US',
        postalCode: '10001',
      },
      country: 'US',
      accountNumber: 'ACC123456',
      nationalIdentification: 'SSN123456789',
    },
    beneficiary: {
      name: 'Jane Smith',
      address: {
        addressLine: ['456 Oak Ave'],
        city: 'London',
        country: 'GB',
        postalCode: 'SW1A 1AA',
      },
      country: 'GB',
      accountNumber: 'ACC789012',
      nationalIdentification: 'NI123456',
    },
    transaction: {
      amount: 500,
      currency: 'USD',
      timestamp: new Date(),
      purpose: 'Payment for services',
    },
    originatorVasp: 'VASP-US-001',
    beneficiaryVasp: 'VASP-GB-001',
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateAll', () => {
    it('should pass all validations for valid data', async () => {
      const ivmsData = createValidIVMSData();
      const results = await service.validateAll(ivmsData);

      expect(results.length).toBeGreaterThan(0);
      expect(service.hasFailures(results)).toBe(false);
    });

    it('should return warnings for high-risk amounts', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = 15000;

      const results = await service.validateAll(ivmsData);
      const warnings = service.getWarnings(results);

      expect(warnings.length).toBeGreaterThan(0);
      expect(warnings.some((w) => w.validationType === ValidationType.AMOUNT_LIMIT)).toBe(true);
    });

    it('should fail validation for sanctioned countries', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.originator.country = 'KP'; // North Korea

      const results = await service.validateAll(ivmsData);

      expect(service.hasFailures(results)).toBe(true);
      const failures = service.getFailures(results);
      expect(
        failures.some((f) => f.validationType === ValidationType.COUNTRY_RESTRICTION),
      ).toBe(true);
    });

    it('should fail validation for missing required fields', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.originator.name = '';

      const results = await service.validateAll(ivmsData);

      expect(service.hasFailures(results)).toBe(true);
      const failures = service.getFailures(results);
      expect(
        failures.some((f) => f.validationType === ValidationType.DATA_COMPLETENESS),
      ).toBe(true);
    });
  });

  describe('amount validation', () => {
    it('should pass for amounts below reporting threshold', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = 500;

      const results = await service.validateAll(ivmsData);
      const amountValidation = results.find((r) => r.validationType === ValidationType.AMOUNT_LIMIT);

      expect(amountValidation.result).toBe(ValidationResult.PASSED);
    });

    it('should warn for amounts above reporting threshold', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = 5000;

      const results = await service.validateAll(ivmsData);
      const amountValidation = results.find((r) => r.validationType === ValidationType.AMOUNT_LIMIT);

      expect(amountValidation.result).toBe(ValidationResult.WARNING);
      expect(amountValidation.reason).toContain('reporting threshold');
    });

    it('should fail for zero or negative amounts', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = 0;

      const results = await service.validateAll(ivmsData);
      const amountValidation = results.find((r) => r.validationType === ValidationType.AMOUNT_LIMIT);

      expect(amountValidation.result).toBe(ValidationResult.FAILED);
    });
  });

  describe('country restrictions', () => {
    it('should fail for sanctioned originator country', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.originator.country = 'IR'; // Iran

      const results = await service.validateAll(ivmsData);
      const failures = service.getFailures(results);

      expect(failures.length).toBeGreaterThan(0);
      expect(
        failures.some(
          (f) =>
            f.validationType === ValidationType.COUNTRY_RESTRICTION &&
            f.reason.includes('Iran'),
        ),
      ).toBe(true);
    });

    it('should fail for sanctioned beneficiary country', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.beneficiary.country = 'SY'; // Syria

      const results = await service.validateAll(ivmsData);
      const failures = service.getFailures(results);

      expect(failures.length).toBeGreaterThan(0);
      expect(
        failures.some(
          (f) =>
            f.validationType === ValidationType.COUNTRY_RESTRICTION &&
            f.reason.includes('Syria'),
        ),
      ).toBe(true);
    });

    it('should pass for non-sanctioned countries', async () => {
      const ivmsData = createValidIVMSData();

      const results = await service.validateAll(ivmsData);
      const countryValidations = results.filter(
        (r) => r.validationType === ValidationType.COUNTRY_RESTRICTION,
      );

      expect(countryValidations.some((v) => v.result === ValidationResult.PASSED)).toBe(true);
    });
  });

  describe('data completeness', () => {
    it('should pass when all required and recommended fields are present', async () => {
      const ivmsData = createValidIVMSData();

      const results = await service.validateAll(ivmsData);
      const completenessValidation = results.find(
        (r) => r.validationType === ValidationType.DATA_COMPLETENESS,
      );

      expect(completenessValidation.result).toBe(ValidationResult.PASSED);
    });

    it('should warn when recommended fields are missing', async () => {
      const ivmsData = createValidIVMSData();
      delete ivmsData.originator.nationalIdentification;
      delete ivmsData.transaction.purpose;

      const results = await service.validateAll(ivmsData);
      const completenessValidation = results.find(
        (r) => r.validationType === ValidationType.DATA_COMPLETENESS,
      );

      expect(completenessValidation.result).toBe(ValidationResult.WARNING);
      expect(completenessValidation.reason).toContain('recommended');
    });

    it('should fail when required fields are missing', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.originator.accountNumber = '';

      const results = await service.validateAll(ivmsData);
      const completenessValidation = results.find(
        (r) => r.validationType === ValidationType.DATA_COMPLETENESS,
      );

      expect(completenessValidation.result).toBe(ValidationResult.FAILED);
    });
  });

  describe('helper methods', () => {
    it('hasFailures should correctly identify failures', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = -100;

      const results = await service.validateAll(ivmsData);

      expect(service.hasFailures(results)).toBe(true);
    });

    it('getFailures should return only failed validations', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.originator.country = 'KP';

      const results = await service.validateAll(ivmsData);
      const failures = service.getFailures(results);

      expect(failures.every((f) => f.result === ValidationResult.FAILED)).toBe(true);
    });

    it('getWarnings should return only warning validations', async () => {
      const ivmsData = createValidIVMSData();
      ivmsData.transaction.amount = 5000;

      const results = await service.validateAll(ivmsData);
      const warnings = service.getWarnings(results);

      expect(warnings.every((w) => w.result === ValidationResult.WARNING)).toBe(true);
    });
  });
});

