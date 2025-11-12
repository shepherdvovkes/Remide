import { Injectable, Logger, NotFoundException, Inject } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Transaction, TransactionStatus } from '../entities/transaction.entity';
import { TravelRuleData } from '../entities/travel-rule-data.entity';
import { PolicyValidation } from '../entities/policy-validation.entity';
import { EncryptionService } from './encryption.service';
import { PolicyValidationService } from './policy-validation.service';
import { AuditService } from './audit.service';
import { InitiateDto } from '../dto/initiate.dto';
import { RespondDto, ResponseStatus } from '../dto/respond.dto';
import { IVMSData } from '../interfaces/ivms-101.interface';
import { PolicyViolationException } from '../exceptions/policy-violation.exception';
import { ValidationException } from '../exceptions/validation.exception';
import {
  ITransactionRepository,
  ITravelRuleDataRepository,
  IPolicyValidationRepository,
} from '../interfaces/repositories.interface';

@Injectable()
export class TravelRuleService {
  private readonly logger = new Logger(TravelRuleService.name);

  constructor(
    @Inject('ITransactionRepository')
    private readonly transactionRepository: ITransactionRepository,
    @Inject('ITravelRuleDataRepository')
    private readonly travelRuleDataRepository: ITravelRuleDataRepository,
    @Inject('IPolicyValidationRepository')
    private readonly policyValidationRepository: IPolicyValidationRepository,
    private readonly encryptionService: EncryptionService,
    private readonly policyValidationService: PolicyValidationService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Initiates a new Travel Rule data exchange
   */
  async initiate(initiateDto: InitiateDto) {
    this.logger.log('Initiating Travel Rule data exchange');

    const referenceId = uuidv4();

    try {
      // Audit: Transaction initiated
      await this.auditService.logTransactionInitiated(
        referenceId,
        initiateDto.originatorVasp,
        initiateDto.beneficiaryVasp,
        initiateDto.transaction.amount,
        initiateDto.transaction.currency,
      );
    } catch (error) {
      // Log but don't fail transaction if audit fails
      this.logger.warn('Failed to log transaction initiation audit', error.stack);
    }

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
      
      // Audit: Transaction failed due to policy violations
      await this.auditService.logTransactionFailed(
        null,
        referenceId,
        'Policy validation failed',
        { failures },
      );
      
      throw new PolicyViolationException('Policy validation failed', failures);
    }

    // Create transaction record
    const transaction = new Transaction();
    transaction.referenceId = referenceId;
    transaction.originatorVasp = initiateDto.originatorVasp;
    transaction.beneficiaryVasp = initiateDto.beneficiaryVasp;
    transaction.amount = initiateDto.transaction.amount;
    transaction.currency = initiateDto.transaction.currency;
    transaction.status = TransactionStatus.VALIDATED;

    await this.transactionRepository.save(transaction);
    this.logger.debug(`Transaction created with ID: ${transaction.id}`);

    // Audit: Transaction validated
    try {
      const warnings = this.policyValidationService.getWarnings(validationResults);
      await this.auditService.logTransactionValidated(
        transaction.id,
        referenceId,
        validationResults.filter((r) => r.result === 'passed').length,
        warnings.length,
      );

      // Log individual policy validations
      for (const validation of validationResults) {
        await this.auditService.logPolicyValidation(
          transaction.id,
          referenceId,
          validation.validationType,
          validation.result,
          validation.reason,
        );
      }
    } catch (error) {
      // Log but don't fail transaction if audit fails
      this.logger.warn('Failed to log validation audit events', error.stack);
    }

    // Encrypt IVMS data
    this.logger.debug('Encrypting IVMS data');
    const { encryptedData, keyId, metadata } = this.encryptionService.encrypt(ivmsData);

    // Audit: Encryption performed
    try {
      await this.auditService.logEncryptionPerformed(
        transaction.id,
        referenceId,
        keyId,
      );
    } catch (error) {
      // Log but don't fail transaction if audit fails
      this.logger.warn('Failed to log encryption audit', error.stack);
    }

    // Store encrypted data
    const travelRuleData = new TravelRuleData();
    travelRuleData.transactionId = transaction.id;
    travelRuleData.encryptedIvmsData = encryptedData;
    travelRuleData.encryptionKeyId = keyId;
    travelRuleData.encryptionMetadata = metadata;

    await this.travelRuleDataRepository.save(travelRuleData);
    this.logger.debug('Travel Rule data stored');

    // Store validation results
    const validationEntities = validationResults.map((result) => {
      const validation = new PolicyValidation();
      validation.transactionId = transaction.id;
      validation.validationType = result.validationType;
      validation.result = result.result;
      validation.reason = result.reason;
      validation.metadata = result.metadata;
      return validation;
    });

    await this.policyValidationRepository.saveMany(validationEntities);
    this.logger.debug(`Stored ${validationEntities.length} validation results`);

    this.logger.log(`Travel Rule initiation completed. Reference ID: ${referenceId}`);

    // Get warnings
    const warnings = this.policyValidationService.getWarnings(validationResults);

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
    const transaction = await this.transactionRepository.findByReferenceId(
      respondDto.transactionReferenceId,
    );

    if (!transaction) {
      // Audit: Error occurred
      await this.auditService.logError(
        'Transaction not found',
        null,
        respondDto.transactionReferenceId,
      );
      
      throw new NotFoundException(
        `Transaction with reference ID ${respondDto.transactionReferenceId} not found`,
      );
    }

    // Validate transaction status
    if (
      transaction.status === TransactionStatus.COMPLETED ||
      transaction.status === TransactionStatus.FAILED
    ) {
      // Audit: Error occurred
      await this.auditService.logError(
        'Transaction already completed or failed',
        transaction.id,
        respondDto.transactionReferenceId,
        { currentStatus: transaction.status },
      );
      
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
      
      // Audit: Decryption performed
      await this.auditService.logDecryptionPerformed(
        transaction.id,
        respondDto.transactionReferenceId,
      );
    } catch (error) {
      this.logger.error('Failed to decrypt response data', error.stack);
      transaction.status = TransactionStatus.FAILED;
      await this.transactionRepository.save(transaction);
      
      // Audit: Transaction failed
      await this.auditService.logTransactionFailed(
        transaction.id,
        respondDto.transactionReferenceId,
        'Failed to decrypt response data',
        { error: error.message },
      );
      
      throw new ValidationException('Invalid encrypted data in response', {
        error: error.message,
      });
    }

    // Audit: Transaction responded
    try {
      await this.auditService.logTransactionResponded(
        transaction.id,
        respondDto.transactionReferenceId,
        respondDto.responseStatus,
        respondDto.respondingVasp,
      );
    } catch (error) {
      // Log but don't fail transaction if audit fails
      this.logger.warn('Failed to log transaction response audit', error.stack);
    }

    // Update transaction status based on response
    switch (respondDto.responseStatus) {
      case ResponseStatus.ACCEPTED:
        transaction.status = TransactionStatus.COMPLETED;
        this.logger.log('Transaction accepted and completed');
        
        // Audit: Transaction completed
        try {
          await this.auditService.logTransactionCompleted(
            transaction.id,
            respondDto.transactionReferenceId,
            TransactionStatus.COMPLETED,
          );
        } catch (error) {
          this.logger.warn('Failed to log transaction completion audit', error.stack);
        }
        break;
      case ResponseStatus.REJECTED:
        transaction.status = TransactionStatus.REJECTED;
        this.logger.log('Transaction rejected');
        
        // Audit: Transaction rejected
        try {
          await this.auditService.logTransactionRejected(
            transaction.id,
            respondDto.transactionReferenceId,
            respondDto.reason || 'No reason provided',
          );
        } catch (error) {
          this.logger.warn('Failed to log transaction rejection audit', error.stack);
        }
        break;
      case ResponseStatus.PENDING:
        transaction.status = TransactionStatus.PENDING_VALIDATION;
        this.logger.log('Transaction pending further validation');
        break;
    }

    await this.transactionRepository.save(transaction);

    // Store response data
    const responseTravelRuleData = new TravelRuleData();
    responseTravelRuleData.transactionId = transaction.id;
    responseTravelRuleData.encryptedIvmsData = respondDto.encryptedData;
    responseTravelRuleData.encryptionKeyId = 'response-key';
    responseTravelRuleData.encryptionMetadata = JSON.stringify({
      responseStatus: respondDto.responseStatus,
      reason: respondDto.reason,
      respondingVasp: respondDto.respondingVasp,
      timestamp: new Date().toISOString(),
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

    const transaction = await this.transactionRepository.findByReferenceId(referenceId);

    if (!transaction) {
      throw new NotFoundException(`Transaction with reference ID ${referenceId} not found`);
    }

    // Audit: Data accessed
    try {
      await this.auditService.logDataAccessed(
        referenceId,
        'system',
        null,
        null,
        { action: 'getTransaction' },
      );
    } catch (error) {
      // Log but don't fail query if audit fails
      this.logger.warn('Failed to log data access audit', error.stack);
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

