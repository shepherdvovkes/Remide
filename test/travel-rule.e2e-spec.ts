import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/filters/http-exception.filter';

describe('Travel Rule API (e2e)', () => {
  let app: INestApplication;
  let transactionReferenceId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Apply same configuration as main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    app.useGlobalFilters(new HttpExceptionFilter());
    app.enableCors();

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /travel-rule/initiate', () => {
    const validInitiateRequest = {
      originator: {
        name: 'John Doe',
        address: {
          addressLine: ['123 Main St', 'Apt 4B'],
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
        timestamp: new Date().toISOString(),
        purpose: 'Payment for services',
      },
      originatorVasp: 'VASP-US-001',
      beneficiaryVasp: 'VASP-GB-001',
    };

    it('should successfully initiate a travel rule exchange', () => {
      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(validInitiateRequest)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('transactionReferenceId');
          expect(res.body).toHaveProperty('status', 'validated');
          expect(res.body).toHaveProperty('encryptedData');
          expect(res.body).toHaveProperty('validations');
          expect(res.body.validations.passed).toBeGreaterThan(0);
          expect(res.body.validations.failed).toBe(0);

          // Store for later tests
          transactionReferenceId = res.body.transactionReferenceId;
        });
    });

    it('should return warnings for high-risk amounts', () => {
      const highAmountRequest = {
        ...validInitiateRequest,
        transaction: {
          ...validInitiateRequest.transaction,
          amount: 15000,
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(highAmountRequest)
        .expect(201)
        .expect((res) => {
          expect(res.body.validations.warnings).toBeGreaterThan(0);
          expect(res.body.warnings).toBeDefined();
        });
    });

    it('should reject transactions with sanctioned countries', () => {
      const sanctionedRequest = {
        ...validInitiateRequest,
        originator: {
          ...validInitiateRequest.originator,
          country: 'KP',
          address: {
            ...validInitiateRequest.originator.address,
            country: 'KP',
          },
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(sanctionedRequest)
        .expect(422)
        .expect((res) => {
          expect(res.body.error).toBe('Policy Violation');
          expect(res.body.violations).toBeDefined();
          expect(res.body.violations.length).toBeGreaterThan(0);
        });
    });

    it('should validate required fields', () => {
      const invalidRequest = {
        ...validInitiateRequest,
        originator: {
          ...validInitiateRequest.originator,
          name: '',
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(invalidRequest)
        .expect(400);
    });

    it('should validate currency format', () => {
      const invalidCurrencyRequest = {
        ...validInitiateRequest,
        transaction: {
          ...validInitiateRequest.transaction,
          currency: 'US',
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(invalidCurrencyRequest)
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain('currency');
        });
    });

    it('should reject negative amounts', () => {
      const negativeAmountRequest = {
        ...validInitiateRequest,
        transaction: {
          ...validInitiateRequest.transaction,
          amount: -100,
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(negativeAmountRequest)
        .expect(400);
    });

    it('should validate country code format', () => {
      const invalidCountryRequest = {
        ...validInitiateRequest,
        originator: {
          ...validInitiateRequest.originator,
          country: 'USA',
        },
      };

      return request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send(invalidCountryRequest)
        .expect(400);
    });
  });

  describe('POST /travel-rule/respond', () => {
    let encryptedTestData: string;

    beforeAll(async () => {
      // Create a transaction first
      const initResponse = await request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send({
          originator: {
            name: 'Test User',
            address: {
              addressLine: ['123 Test St'],
              city: 'Test City',
              country: 'US',
            },
            country: 'US',
            accountNumber: 'TEST123',
          },
          beneficiary: {
            name: 'Test Beneficiary',
            address: {
              addressLine: ['456 Test Ave'],
              city: 'Test Town',
              country: 'GB',
            },
            country: 'GB',
            accountNumber: 'TEST456',
          },
          transaction: {
            amount: 100,
            currency: 'USD',
            timestamp: new Date().toISOString(),
          },
          originatorVasp: 'VASP-TEST-1',
          beneficiaryVasp: 'VASP-TEST-2',
        });

      transactionReferenceId = initResponse.body.transactionReferenceId;
      encryptedTestData = initResponse.body.encryptedData;
    });

    it('should successfully respond to a transaction', () => {
      return request(app.getHttpServer())
        .post('/travel-rule/respond')
        .send({
          transactionReferenceId,
          responseStatus: 'accepted',
          encryptedData: encryptedTestData,
          reason: 'Transaction approved',
          respondingVasp: 'VASP-TEST-2',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('transactionReferenceId', transactionReferenceId);
          expect(res.body).toHaveProperty('status', 'completed');
          expect(res.body).toHaveProperty('responseStatus', 'accepted');
          expect(res.body).toHaveProperty('decryptedResponseData');
        });
    });

    it('should handle rejected responses', async () => {
      // Create new transaction
      const initResponse = await request(app.getHttpServer())
        .post('/travel-rule/initiate')
        .send({
          originator: {
            name: 'Test User 2',
            address: {
              addressLine: ['789 Test Blvd'],
              city: 'Test City',
              country: 'US',
            },
            country: 'US',
            accountNumber: 'TEST789',
          },
          beneficiary: {
            name: 'Test Beneficiary 2',
            address: {
              addressLine: ['321 Test Ln'],
              city: 'Test Town',
              country: 'GB',
            },
            country: 'GB',
            accountNumber: 'TEST321',
          },
          transaction: {
            amount: 200,
            currency: 'USD',
            timestamp: new Date().toISOString(),
          },
          originatorVasp: 'VASP-TEST-3',
          beneficiaryVasp: 'VASP-TEST-4',
        });

      return request(app.getHttpServer())
        .post('/travel-rule/respond')
        .send({
          transactionReferenceId: initResponse.body.transactionReferenceId,
          responseStatus: 'rejected',
          encryptedData: initResponse.body.encryptedData,
          reason: 'Failed compliance check',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.status).toBe('rejected');
          expect(res.body.responseStatus).toBe('rejected');
        });
    });

    it('should return 404 for non-existent transaction', () => {
      return request(app.getHttpServer())
        .post('/travel-rule/respond')
        .send({
          transactionReferenceId: 'non-existent-id',
          responseStatus: 'accepted',
          encryptedData: encryptedTestData,
        })
        .expect(404);
    });

    it('should validate required fields', () => {
      return request(app.getHttpServer())
        .post('/travel-rule/respond')
        .send({
          transactionReferenceId: transactionReferenceId,
          responseStatus: 'accepted',
        })
        .expect(400);
    });

    it('should validate response status enum', () => {
      return request(app.getHttpServer())
        .post('/travel-rule/respond')
        .send({
          transactionReferenceId,
          responseStatus: 'invalid-status',
          encryptedData: encryptedTestData,
        })
        .expect(400);
    });
  });

  describe('GET /travel-rule/transaction/:referenceId', () => {
    it('should retrieve transaction details', () => {
      return request(app.getHttpServer())
        .get(`/travel-rule/transaction/${transactionReferenceId}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('referenceId', transactionReferenceId);
          expect(res.body).toHaveProperty('originatorVasp');
          expect(res.body).toHaveProperty('beneficiaryVasp');
          expect(res.body).toHaveProperty('amount');
          expect(res.body).toHaveProperty('currency');
          expect(res.body).toHaveProperty('status');
          expect(res.body).toHaveProperty('validations');
          expect(Array.isArray(res.body.validations)).toBe(true);
        });
    });

    it('should return 404 for non-existent transaction', () => {
      return request(app.getHttpServer())
        .get('/travel-rule/transaction/non-existent-id')
        .expect(404);
    });
  });
});

