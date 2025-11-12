import { Test, TestingModule } from '@nestjs/testing';
import { EncryptionService } from './encryption.service';
import { EncryptionException } from '../exceptions/encryption.exception';

describe('EncryptionService', () => {
  let service: EncryptionService;

  beforeAll(() => {
    // Set required environment variables
    process.env.ENCRYPTION_KEY = '12345678901234567890123456789012';
    process.env.ENCRYPTION_IV = '1234567890123456';
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EncryptionService],
    }).compile();

    service = module.get<EncryptionService>(EncryptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('encrypt', () => {
    it('should encrypt data successfully', () => {
      const testData = { message: 'test data', value: 12345 };
      const result = service.encrypt(testData);

      expect(result).toHaveProperty('encryptedData');
      expect(result).toHaveProperty('keyId');
      expect(result).toHaveProperty('metadata');
      expect(typeof result.encryptedData).toBe('string');
      expect(result.encryptedData.length).toBeGreaterThan(0);
    });

    it('should generate unique key IDs for each encryption', () => {
      const testData = { message: 'test' };
      const result1 = service.encrypt(testData);
      const result2 = service.encrypt(testData);

      expect(result1.keyId).not.toBe(result2.keyId);
    });

    it('should include metadata with algorithm and timestamp', () => {
      const testData = { message: 'test' };
      const result = service.encrypt(testData);

      const metadata = JSON.parse(result.metadata);
      expect(metadata).toHaveProperty('algorithm', 'AES-256-CBC');
      expect(metadata).toHaveProperty('keyId');
      expect(metadata).toHaveProperty('timestamp');
    });
  });

  describe('decrypt', () => {
    it('should decrypt encrypted data successfully', () => {
      const testData = { message: 'test data', value: 12345 };
      const { encryptedData } = service.encrypt(testData);

      const decrypted = service.decrypt(encryptedData);

      expect(decrypted).toEqual(testData);
    });

    it('should handle complex objects', () => {
      const complexData = {
        nested: {
          object: {
            with: 'values',
          },
        },
        array: [1, 2, 3],
        boolean: true,
        number: 42,
      };

      const { encryptedData } = service.encrypt(complexData);
      const decrypted = service.decrypt(encryptedData);

      expect(decrypted).toEqual(complexData);
    });

    it('should throw EncryptionException for invalid encrypted data', () => {
      expect(() => service.decrypt('invalid-encrypted-data')).toThrow(EncryptionException);
    });

    it('should throw EncryptionException for empty string', () => {
      expect(() => service.decrypt('')).toThrow(EncryptionException);
    });
  });

  describe('validateEncryptedData', () => {
    it('should return true for valid encrypted data', () => {
      const testData = { message: 'test' };
      const { encryptedData } = service.encrypt(testData);

      expect(service.validateEncryptedData(encryptedData)).toBe(true);
    });

    it('should throw EncryptionException for invalid data', () => {
      expect(() => service.validateEncryptedData('invalid')).toThrow(EncryptionException);
    });

    it('should throw EncryptionException for non-string data', () => {
      expect(() => service.validateEncryptedData(null as any)).toThrow(EncryptionException);
      expect(() => service.validateEncryptedData(undefined as any)).toThrow(EncryptionException);
    });
  });
});

