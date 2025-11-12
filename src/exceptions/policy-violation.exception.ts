import { HttpException, HttpStatus } from '@nestjs/common';
import { ValidationResultDetail } from '../services/policy-validation.service';

export class PolicyViolationException extends HttpException {
  constructor(message: string, violations: ValidationResultDetail[]) {
    super(
      {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        error: 'Policy Violation',
        message,
        violations,
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

