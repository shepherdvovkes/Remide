import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Transaction, TransactionStatus } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';
import { EncryptionService } from './encryption.service';
import { PolicyValidationService } from './policy-validation.service';
import { InitiateDto } from '../dto/initiate.dto';
import { RespondDto, ResponseStatus } from '../dto/respond.dto';
import { IVMSData } from '../interfaces/ivms-101.interface';
import { PolicyViolationException } from '../exceptions/policy-violation.exception';
import { ValidationException } from '../exceptions/validation.exception';

@Injectable()
export class TravelRuleService {
  private readonly logger = new Logger(TravelRuleService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly transactionRepository: Repository<Transaction>,
    @InjectRepository(TravelRuleData)
    private readonly travelRuleDataRepository: Repository<TravelRuleData>,
    @InjectRepository(PolicyValidation)
    private readonly policyValidationRepository: Repository<PolicyValidation>,
    private readonly encryptionService: EncryptionService,
    private readonly policyValidationService: PolicyValidationService,
  ) {}

  /**
   * Initiates a new Travel Rule data exchange
   */
  async initiate(initiateDto: InitiateDto) {
    this.logger.log('Initiating Travel Rule data exchange');

    const referenceId = uuidv4();

    // Build IVMS data structure
    const ivmsData: IVMSData = {
      originator: {
        name: initiateDto.originator.name,
        address: initiateDto.originator.address,
        country: initiateDto.originator.country,
        accountNumber: initiateDto.originator.accountNumber,
        nationalIdentification: initiateDto.originator.nationalIdentification,
        customerIdentification: initiateDto.originator.customerIdentification,
      },
      beneficiary: {
        name: initiateDto.beneficiary.name,
        address: initiateDto.beneficiary.address,
        country: initiateDto.beneficiary.country,
        accountNumber: initiateDto.beneficiary.accountNumber,
        nationalIdentification: initiateDto.beneficiary.nationalIdentification,
        customerIdentification: initiateDto.beneficiary.customerIdentification,
      },
      transaction: {
        amount: initiateDto.transaction.amount,
        currency: initiateDto.transaction.currency,
        timestamp: new Date(initiateDto.transaction.timestamp),
        purpose: initiateDto.transaction.purpose,
        transactionType: initiateDto.transaction.transactionType,
      },
      originatorVasp: initiateDto.originatorVasp,
      beneficiaryVasp: initiateDto.beneficiaryVasp,
    };

    // Validate policies
    this.logger.debug('Running policy validations');
    const validationResults = await this.policyValidationService.validateAll(ivmsData);

    // Check for failures
    if (this.policyValidationService.hasFailures(validationResults)) {
      const failures = this.policyValidationService.getFailures(validationResults);
      this.logger.warn('Policy validation failed', { failures });
      throw new PolicyViolationException('Policy validation failed', failures);
    }

    // Create transaction record
    const transaction = this.transactionRepository.create({
      referenceId,
      originatorVasp: initiateDto.originatorVasp,
      beneficiaryVasp: initiateDto.beneficiaryVasp,
      amount: initiateDto.transaction.amount,
      currency: initiateDto.transaction.currency,
      status: TransactionStatus.VALIDATED,
    });

    await this.transactionRepository.save(transaction);
    this.logger.debug(`Transaction created with ID: ${transaction.id}`);

    // Encrypt IVMS data
    this.logger.debug('Encrypting IVMS data');
    const { encryptedData, keyId, metadata } = this.encryptionService.encrypt(ivmsData);

    // Store encrypted data
    const travelRuleData = this.travelRuleDataRepository.create({
      transactionId: transaction.id,
      encryptedIvmsData: encryptedData,
      encryptionKeyId: keyId,
      encryptionMetadata: metadata,
    });

    await this.travelRuleDataRepository.save(travelRuleData);
    this.logger.debug('Travel Rule data stored');

    // Store validation results
    const validationEntities = validationResults.map((result) =>
      this.policyValidationRepository.create({
        transactionId: transaction.id,
        validationType: result.validationType,
        result: result.result,
        reason: result.reason,
        metadata: result.metadata,
      }),
    );

    await this.policyValidationRepository.save(validationEntities);
    this.logger.debug(`Stored ${validationEntities.length} validation results`);

    // Get warnings if any
    const warnings = this.policyValidationService.getWarnings(validationResults);

    this.logger.log(`Travel Rule initiation completed. Reference ID: ${referenceId}`);

    return {
      transactionReferenceId: referenceId,
      status: transaction.status,
      encryptedData: encryptedData,
      validations: {
        passed: validationResults.filter((r) => r.result === 'passed').length,
        warnings: warnings.length,
        failed: 0,
      },
      warnings: warnings.length > 0 ? warnings : undefined,
      createdAt: transaction.createdAt,
    };
  }

  /**
   * Responds to a Travel Rule data exchange
   */
  async respond(respondDto: RespondDto) {
    this.logger.log(
      `Processing response for transaction: ${respondDto.transactionReferenceId}`,
    );

    // Find transaction
    const transaction = await this.transactionRepository.findOne({
      where: { referenceId: respondDto.transactionReferenceId },
      relations: ['travelRuleData', 'policyValidations'],
    });

    if (!transaction) {
      throw new NotFoundException(
        `Transaction with reference ID ${respondDto.transactionReferenceId} not found`,
      );
    }

    // Validate transaction status
    if (
      transaction.status === TransactionStatus.COMPLETED ||
      transaction.status === TransactionStatus.FAILED
    ) {
      throw new ValidationException(
        'Transaction already completed or failed',
        { currentStatus: transaction.status },
      );
    }

    // Decrypt and validate response data
    this.logger.debug('Decrypting response data');
    let decryptedData: any;
    try {
      decryptedData = this.encryptionService.decrypt(respondDto.encryptedData);
    } catch (error) {
      this.logger.error('Failed to decrypt response data', error.stack);
      transaction.status = TransactionStatus.FAILED;
      await this.transactionRepository.save(transaction);
      throw new ValidationException('Invalid encrypted data in response', {
        error: error.message,
      });
    }

    // Update transaction status based on response
    switch (respondDto.responseStatus) {
      case ResponseStatus.ACCEPTED:
        transaction.status = TransactionStatus.COMPLETED;
        this.logger.log('Transaction accepted and completed');
        break;
      case ResponseStatus.REJECTED:
        transaction.status = TransactionStatus.REJECTED;
        this.logger.log('Transaction rejected');
        break;
      case ResponseStatus.PENDING:
        transaction.status = TransactionStatus.PENDING_VALIDATION;
        this.logger.log('Transaction pending further validation');
        break;
    }

    await this.transactionRepository.save(transaction);

    // Store response data
    const responseTravelRuleData = this.travelRuleDataRepository.create({
      transactionId: transaction.id,
      encryptedIvmsData: respondDto.encryptedData,
      encryptionKeyId: 'response-key',
      encryptionMetadata: JSON.stringify({
        responseStatus: respondDto.responseStatus,
        reason: respondDto.reason,
        respondingVasp: respondDto.respondingVasp,
        timestamp: new Date().toISOString(),
      }),
    });

    await this.travelRuleDataRepository.save(responseTravelRuleData);

    this.logger.log('Response processed successfully');

    return {
      transactionReferenceId: transaction.referenceId,
      status: transaction.status,
      responseStatus: respondDto.responseStatus,
      decryptedResponseData: decryptedData,
      updatedAt: transaction.updatedAt,
    };
  }

  /**
   * Gets transaction details by reference ID
   */
  async getTransaction(referenceId: string) {
    this.logger.debug(`Fetching transaction: ${referenceId}`);

    const transaction = await this.transactionRepository.findOne({
      where: { referenceId },
      relations: ['travelRuleData', 'policyValidations'],
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction with reference ID ${referenceId} not found`);
    }

    return {
      referenceId: transaction.referenceId,
      originatorVasp: transaction.originatorVasp,
      beneficiaryVasp: transaction.beneficiaryVasp,
      amount: transaction.amount,
      currency: transaction.currency,
      status: transaction.status,
      validations: transaction.policyValidations.map((v) => ({
        type: v.validationType,
        result: v.result,
        reason: v.reason,
        metadata: v.metadata,
        createdAt: v.createdAt,
      })),
      dataRecords: transaction.travelRuleData.length,
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
    };
  }
}

