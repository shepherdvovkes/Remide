# Travel Rule API - Architecture Documentation

## System Overview

The Travel Rule API is a NestJS-based microservice designed to facilitate secure, compliant data exchange between Virtual Asset Service Providers (VASPs) in accordance with FATF Travel Rule requirements.

## Architecture Patterns

### 1. Layered Architecture

The application follows a clean layered architecture:

```
┌─────────────────────────────────────┐
│         Presentation Layer          │
│    (Controllers, DTOs, Filters)     │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│        Application Layer            │
│     (Services, Business Logic)      │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│          Domain Layer               │
│  (Entities, Interfaces, Policies)   │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│      Infrastructure Layer           │
│   (Database, Encryption, Config)    │
└─────────────────────────────────────┘
```

### 2. Dependency Injection

NestJS's built-in dependency injection container manages all services and dependencies:

- **Singleton Services**: All services are singleton-scoped by default
- **Module Organization**: Related components grouped into modules
- **Loose Coupling**: Services depend on abstractions, not concrete implementations

### 3. Repository Pattern

TypeORM repositories provide abstraction over database operations:

- `Repository<Transaction>`
- `Repository<TravelRuleData>`
- `Repository<PolicyValidation>`

## Core Components

### Controllers

#### TravelRuleController

**Responsibilities:**
- HTTP request/response handling
- Input validation coordination
- Logging request lifecycle
- Response transformation

**Endpoints:**
- `POST /travel-rule/initiate` - Start new exchange
- `POST /travel-rule/respond` - Respond to exchange
- `GET /travel-rule/transaction/:id` - Query transaction

### Services

#### TravelRuleService

**Purpose:** Orchestrates the entire Travel Rule workflow

**Responsibilities:**
- Coordinate between encryption and validation services
- Manage transaction lifecycle
- Persist data to database
- Handle business logic

**Key Methods:**
```typescript
initiate(dto: InitiateDto): Promise<InitiateResponse>
respond(dto: RespondDto): Promise<RespondResponse>
getTransaction(id: string): Promise<TransactionDetails>
```

#### EncryptionService

**Purpose:** Handle all cryptographic operations

**Responsibilities:**
- AES-256-CBC encryption/decryption
- Key management
- Data integrity validation

**Security Features:**
- Environment-based key storage
- Unique key IDs per encryption
- Metadata tracking (algorithm, timestamp)

**Key Methods:**
```typescript
encrypt(data: any): EncryptedResult
decrypt(encryptedData: string): any
validateEncryptedData(data: string): boolean
```

#### PolicyValidationService

**Purpose:** Implement Travel Rule compliance checks

**Validation Types:**

1. **Amount Limits**
   - Zero/negative rejection
   - Reporting threshold warnings (≥$1,000)
   - High-risk threshold warnings (≥$10,000)

2. **Country Restrictions**
   - Sanctions list checking
   - Both originator and beneficiary
   - Address country validation

3. **Data Completeness**
   - Required field validation
   - Recommended field warnings
   - IVMS-101 compliance

**Key Methods:**
```typescript
validateAll(ivmsData: IVMSData): Promise<ValidationResultDetail[]>
hasFailures(results: ValidationResultDetail[]): boolean
getFailures(results: ValidationResultDetail[]): ValidationResultDetail[]
getWarnings(results: ValidationResultDetail[]): ValidationResultDetail[]
```

### Data Models

#### Transaction Entity

Core transaction record with status tracking:

```
Status Flow:
initiated → pending_validation → validated → responded → completed
                                         ↓
                                    rejected/failed
```

**Key Fields:**
- `referenceId`: Unique identifier for external references
- `status`: Current transaction state
- `amount`, `currency`: Transaction details
- `originatorVasp`, `beneficiaryVasp`: VASP identifiers

#### TravelRuleData Entity

Stores encrypted IVMS-101 data:

**Security:**
- Encrypted at rest
- Key ID for key rotation support
- Metadata for audit trail

#### PolicyValidation Entity

Audit log of all validation checks:

**Benefits:**
- Complete audit trail
- Historical compliance records
- Debug/investigation support

### DTOs (Data Transfer Objects)

#### InitiateDto

**Purpose:** Validate incoming initiation requests

**Validation Rules:**
- Class-validator decorators
- Nested object validation
- Type transformation
- Custom validators (currency format, country codes)

**Example:**
```typescript
@IsString()
@IsNotEmpty()
@Length(3, 3)
@Matches(/^[A-Z]{3}$/)
currency: string;
```

#### RespondDto

**Purpose:** Validate response requests

**Features:**
- Enum validation for status
- Reference ID format checking
- Encrypted data validation

### Exception Handling

#### Custom Exceptions

1. **EncryptionException** (500)
   - Encryption/decryption failures
   - Invalid key/IV configuration
   - Data corruption

2. **PolicyViolationException** (422)
   - Policy validation failures
   - Includes detailed violation list
   - Actionable error messages

3. **ValidationException** (400)
   - Input validation errors
   - Business rule violations
   - Data format issues

#### HttpExceptionFilter

**Global exception handler:**
- Consistent error response format
- Development vs. production error details
- Automatic logging
- Stack trace management

**Response Format:**
```json
{
  "statusCode": 422,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/travel-rule/initiate",
  "method": "POST",
  "error": "Policy Violation",
  "message": "Policy validation failed",
  "details": [ /* violation details */ ]
}
```

## Data Flow

### Initiate Flow

```
1. Client sends IVMS-101 data
   ↓
2. DTO validation (class-validator)
   ↓
3. Controller receives validated DTO
   ↓
4. TravelRuleService.initiate()
   ├─→ Build IVMS data structure
   ├─→ PolicyValidationService.validateAll()
   │   ├─→ Validate amounts
   │   ├─→ Check country restrictions
   │   └─→ Verify data completeness
   ├─→ Check for failures → throw PolicyViolationException if failed
   ├─→ Create Transaction entity
   ├─→ EncryptionService.encrypt(ivmsData)
   ├─→ Store TravelRuleData entity
   ├─→ Store PolicyValidation entities
   └─→ Return response with reference ID
   ↓
5. Controller returns response to client
```

### Respond Flow

```
1. Client sends response with reference ID
   ↓
2. DTO validation
   ↓
3. Controller receives validated DTO
   ↓
4. TravelRuleService.respond()
   ├─→ Find transaction by reference ID
   ├─→ Validate transaction status
   ├─→ EncryptionService.decrypt(responseData)
   ├─→ Update transaction status based on response
   ├─→ Store response data
   └─→ Return updated transaction details
   ↓
5. Controller returns response to client
```

## Security Architecture

### 1. Data Encryption

**At Rest:**
- All IVMS-101 data encrypted before storage
- AES-256-CBC with 32-byte key
- Unique IV per encryption operation

**In Transit:**
- HTTPS/TLS (recommended in production)
- CORS configuration

### 2. Input Validation

**Multiple Layers:**
1. **DTO Validation**: Class-validator decorators
2. **Type Safety**: TypeScript compile-time checks
3. **Business Rules**: Service-layer validation
4. **Database Constraints**: TypeORM/PostgreSQL enforcement

### 3. SQL Injection Prevention

- TypeORM parameterized queries
- No raw SQL in application code
- ORM-level sanitization

### 4. Error Handling

**Security Considerations:**
- No sensitive data in error messages
- Stack traces only in development
- Consistent error structure
- Rate limiting ready (not implemented)

## Database Design

### Schema Relationships

```
┌──────────────┐
│ transactions │
└───────┬──────┘
        │ 1
        │
        │ N
    ┌───┴────────────────┐
    │                    │
    ▼                    ▼
┌─────────────────┐  ┌────────────────────┐
│ travel_rule_data│  │ policy_validations │
└─────────────────┘  └────────────────────┘
```

### Indexes

**Performance Optimization:**
- `transactions.reference_id` (unique, indexed)
- `transactions.status` (indexed for status queries)
- `transactions.created_at` (indexed for time-range queries)
- `travel_rule_data.transaction_id` (foreign key, indexed)
- `policy_validations.transaction_id` (foreign key, indexed)
- `policy_validations.validation_type` (indexed for analytics)

### Data Retention

**Considerations for Production:**
- Transaction data: 5+ years (regulatory requirement)
- Audit logs: 7+ years
- Encrypted data: Match transaction retention
- Implement soft deletes for compliance

## Logging Strategy

### Winston Logger Configuration

**Log Levels:**
- `error`: System errors, exceptions
- `warn`: Policy warnings, validation warnings
- `info`: Request lifecycle, business events
- `debug`: Detailed operation info (development only)

**Output Targets:**
1. **Console**: Colored, formatted for development
2. **error.log**: Error-level messages
3. **combined.log**: All messages

**Log Format:**
```
2024-01-15T10:30:00.123Z [TravelRuleService] info: Initiating Travel Rule data exchange
```

### Audit Trail

Every transaction records:
- All validation checks performed
- Results of each validation
- Timestamp of each operation
- Status changes with reasons

## Testing Strategy

### Unit Tests

**Coverage Areas:**
- Service business logic
- Encryption/decryption operations
- Policy validation rules
- Helper methods

**Tools:**
- Jest test framework
- Mocking with Jest
- Code coverage reporting

### Integration Tests

**E2E Testing:**
- Full request/response cycle
- Database interactions
- Error scenarios
- Happy path flows

**Tools:**
- Supertest for HTTP testing
- Test database
- NestJS testing utilities

### Test Data

**Scenarios Covered:**
- Valid transactions (below threshold)
- High-risk amounts (warnings)
- Sanctioned countries (rejections)
- Invalid data (validation errors)
- Missing required fields
- Edge cases (zero amounts, etc.)

## Performance Considerations

### Optimization Strategies

1. **Database**
   - Proper indexing
   - Connection pooling
   - Query optimization

2. **Caching** (Not implemented, but recommended)
   - Policy validation results
   - Sanctioned country lists
   - Redis for distributed cache

3. **Async Processing** (Not implemented, but recommended)
   - Queue-based processing for large volumes
   - Bull queue with Redis

4. **Rate Limiting** (Not implemented, but recommended)
   - Throttle per IP/API key
   - Prevent abuse

## Scalability

### Horizontal Scaling

**Stateless Design:**
- No in-memory session state
- Database for all state
- Load balancer ready

**Considerations:**
- Shared database
- Distributed logging (ELK, Splunk)
- Centralized configuration

### Vertical Scaling

**Resource Usage:**
- CPU: Encryption operations
- Memory: Minimal (stateless)
- I/O: Database operations

## Monitoring & Observability

### Recommended Production Setup

1. **APM (Application Performance Monitoring)**
   - Response time tracking
   - Error rate monitoring
   - Resource utilization

2. **Log Aggregation**
   - Centralized log storage
   - Log analysis and alerting
   - Compliance audit reports

3. **Metrics**
   - Transaction volume
   - Validation failure rates
   - Policy violation counts
   - Response times

4. **Alerts**
   - High error rates
   - Policy violations spike
   - System resource exhaustion
   - Database connection issues

## Future Enhancements

### Potential Improvements

1. **Authentication & Authorization**
   - API key management
   - JWT authentication
   - Role-based access control

2. **Advanced Policy Engine**
   - Configurable rules
   - Dynamic sanctions lists
   - Machine learning risk scoring

3. **Webhook Support**
   - Async notifications
   - Event-driven architecture

4. **API Versioning**
   - Multiple API versions
   - Backward compatibility

5. **Multi-tenancy**
   - VASP isolation
   - Tenant-specific configuration

6. **Enhanced Encryption**
   - Key rotation support
   - Hardware security module (HSM)
   - End-to-end encryption

## Compliance & Regulatory

### FATF Travel Rule

**Requirements Met:**
- Originator information collection
- Beneficiary information collection
- Secure transmission
- Data retention

**Additional Considerations:**
- Jurisdictional variations
- Threshold amounts by country
- Reporting requirements

### Data Protection

**GDPR Considerations:**
- Right to access
- Right to erasure
- Data minimization
- Consent management (if required)

## Deployment Architecture

### Recommended Production Setup

```
┌──────────────┐
│ Load Balancer│
└──────┬───────┘
       │
   ┌───┴────┬─────────┐
   │        │         │
   ▼        ▼         ▼
┌────┐  ┌────┐   ┌────┐
│API │  │API │   │API │  (NestJS instances)
│ 1  │  │ 2  │   │ 3  │
└─┬──┘  └─┬──┘   └─┬──┘
  │       │        │
  └───────┼────────┘
          │
     ┌────▼─────┐
     │PostgreSQL│
     │ (Primary)│
     └────┬─────┘
          │
     ┌────▼─────┐
     │PostgreSQL│
     │(Replica) │
     └──────────┘
```

### Infrastructure Components

- **Load Balancer**: Distribute traffic, health checks
- **API Instances**: Stateless, auto-scaling
- **Database**: Primary + read replica
- **Monitoring**: Prometheus + Grafana
- **Logging**: ELK Stack or cloud equivalent
- **Secrets**: Vault, AWS Secrets Manager, etc.

## Development Workflow

### Local Development

1. Start PostgreSQL: `docker-compose up -d`
2. Install dependencies: `npm install`
3. Run migrations: `npm run migration:run`
4. Start dev server: `npm run start:dev`
5. Run tests: `npm test`

### CI/CD Pipeline

**Recommended Steps:**
1. Lint & format check
2. Unit tests
3. Build application
4. Integration tests
5. Security scanning
6. Docker image build
7. Deploy to staging
8. Smoke tests
9. Deploy to production

## Conclusion

The Travel Rule API implements a robust, scalable, and secure solution for VASP data exchange. The architecture prioritizes:

- **Security**: Encryption, validation, audit trails
- **Compliance**: FATF Travel Rule, data protection
- **Maintainability**: Clean code, comprehensive tests
- **Scalability**: Stateless design, horizontal scaling
- **Observability**: Logging, monitoring, audit trails

This foundation supports current requirements and facilitates future enhancements as regulations and requirements evolve.

