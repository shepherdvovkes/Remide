import { HttpException, HttpStatus } from '@nestjs/common';

export class EncryptionException extends HttpException {
  constructor(message: string, details?: string) {
    super(
      {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        error: 'Encryption Error',
        message,
        details,
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

