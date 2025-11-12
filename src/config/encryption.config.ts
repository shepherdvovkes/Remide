import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Encryption configuration interface
 * Abstracts the source of encryption configuration
 */
export interface IEncryptionConfig {
  getKey(): string;
  getIV(): string;
  validate(): void;
}

/**
 * Default encryption configuration implementation
 * Reads from environment variables via ConfigService
 */
@Injectable()
export class EncryptionConfig implements IEncryptionConfig {
  private readonly key: string;
  private readonly iv: string;

  constructor(private readonly configService: ConfigService) {
    this.key = this.configService.get<string>('ENCRYPTION_KEY');
    this.iv = this.configService.get<string>('ENCRYPTION_IV');
    
    this.validate();
  }

  getKey(): string {
    return this.key;
  }

  getIV(): string {
    return this.iv;
  }

  validate(): void {
    if (!this.key || this.key.length !== 32) {
      throw new Error(
        'ENCRYPTION_KEY must be 32 characters long. ' +
        'Please set a valid ENCRYPTION_KEY environment variable.',
      );
    }

    if (!this.iv || this.iv.length !== 16) {
      throw new Error(
        'ENCRYPTION_IV must be 16 characters long. ' +
        'Please set a valid ENCRYPTION_IV environment variable.',
      );
    }
  }
}

