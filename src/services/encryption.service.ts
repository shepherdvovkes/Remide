import { Injectable, Logger } from '@nestjs/common';
import * as CryptoJS from 'crypto-js';
import { v4 as uuidv4 } from 'uuid';
import { EncryptionException } from '../exceptions/encryption.exception';

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private readonly encryptionKey: string;
  private readonly iv: string;

  constructor() {
    this.encryptionKey = process.env.ENCRYPTION_KEY;
    this.iv = process.env.ENCRYPTION_IV;

    if (!this.encryptionKey || this.encryptionKey.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be 32 characters long');
    }
    if (!this.iv || this.iv.length !== 16) {
      throw new Error('ENCRYPTION_IV must be 16 characters long');
    }
  }

  /**
   * Encrypts data using AES-256-CBC encryption
   * @param data - The data to encrypt
   * @returns Encrypted string and metadata
   */
  encrypt(data: any): { encryptedData: string; keyId: string; metadata: string } {
    try {
      this.logger.debug('Starting encryption process');

      const jsonString = JSON.stringify(data);
      const keyId = uuidv4();

      // Convert key and IV to WordArray
      const key = CryptoJS.enc.Utf8.parse(this.encryptionKey);
      const ivWordArray = CryptoJS.enc.Utf8.parse(this.iv);

      // Encrypt using AES-256-CBC
      const encrypted = CryptoJS.AES.encrypt(jsonString, key, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7,
      });

      const encryptedData = encrypted.toString();

      const metadata = JSON.stringify({
        algorithm: 'AES-256-CBC',
        keyId,
        timestamp: new Date().toISOString(),
      });

      this.logger.debug('Encryption completed successfully');

      return {
        encryptedData,
        keyId,
        metadata,
      };
    } catch (error) {
      this.logger.error('Encryption failed', error.stack);
      throw new EncryptionException('Failed to encrypt data', error.message);
    }
  }

  /**
   * Decrypts AES-256-CBC encrypted data
   * @param encryptedData - The encrypted string
   * @returns Decrypted data
   */
  decrypt(encryptedData: string): any {
    try {
      this.logger.debug('Starting decryption process');

      // Convert key and IV to WordArray
      const key = CryptoJS.enc.Utf8.parse(this.encryptionKey);
      const ivWordArray = CryptoJS.enc.Utf8.parse(this.iv);

      // Decrypt
      const decrypted = CryptoJS.AES.decrypt(encryptedData, key, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7,
      });

      const decryptedString = decrypted.toString(CryptoJS.enc.Utf8);

      if (!decryptedString) {
        throw new Error('Decryption resulted in empty string');
      }

      const data = JSON.parse(decryptedString);

      this.logger.debug('Decryption completed successfully');

      return data;
    } catch (error) {
      this.logger.error('Decryption failed', error.stack);
      throw new EncryptionException('Failed to decrypt data', error.message);
    }
  }

  /**
   * Validates encrypted data format
   * @param encryptedData - The encrypted string to validate
   * @returns true if valid, throws exception otherwise
   */
  validateEncryptedData(encryptedData: string): boolean {
    if (!encryptedData || typeof encryptedData !== 'string') {
      throw new EncryptionException('Invalid encrypted data format', 'Data must be a string');
    }

    // Try to decrypt to validate
    try {
      this.decrypt(encryptedData);
      return true;
    } catch (error) {
      throw new EncryptionException('Invalid encrypted data', 'Cannot decrypt data');
    }
  }
}

