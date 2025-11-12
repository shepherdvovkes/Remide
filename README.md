# Travel Rule API

A comprehensive NestJS-based Travel Rule data exchange service implementing simplified IVMS-101 compliance for virtual asset transfers.

## Overview

This API provides secure, encrypted data exchange capabilities for Virtual Asset Service Providers (VASPs) to comply with Travel Rule regulations. It features:

- **IVMS-101 Compliant Data Structure** - Simplified originator and beneficiary information
- **AES-256 Encryption** - All sensitive data is encrypted at rest
- **Policy Validation** - Automated checks for amount limits, sanctions, and data completeness
- **PostgreSQL Database** - Reliable storage for transaction metadata and audit trails
- **Comprehensive Logging** - Winston-based logging for all operations
- **Full Test Coverage** - Unit and integration tests included

## Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │
       ↓
┌─────────────────────────────────────┐
│     TravelRuleController            │
│  - POST /travel-rule/initiate       │
│  - POST /travel-rule/respond        │
│  - GET /travel-rule/transaction/:id │
└──────┬──────────────────────────────┘
       │
       ↓
┌─────────────────────────────────────┐
│      TravelRuleService              │
│  - Orchestrates workflow            │
│  - Manages transactions             │
└──────┬──────────────────────────────┘
       │
       ├──────────────┬──────────────┐
       ↓              ↓              ↓
┌──────────┐  ┌────────────┐  ┌──────────┐
│Encryption│  │  Policy    │  │PostgreSQL│
│ Service  │  │Validation  │  │ Database │
│          │  │  Service   │  │          │
└──────────┘  └────────────┘  └──────────┘
```

## Prerequisites

- Node.js 18.x or higher
- Docker and Docker Compose
- npm or yarn

## Installation

### 1. Clone the repository

```bash
git clone <repository-url>
cd travel-rule-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=travelrule
DB_PASSWORD=travelrule_password
DB_DATABASE=travelrule_db

# Application Configuration
PORT=3000
NODE_ENV=development

# Encryption Configuration (CHANGE THESE IN PRODUCTION!)
ENCRYPTION_KEY=your-32-character-encryption-key-here-change-this
ENCRYPTION_IV=your-16-char-iv
```

**⚠️ IMPORTANT**: Generate secure random keys for production:

```bash
# Generate 32-character encryption key
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"

# Generate 16-character IV
node -e "console.log(require('crypto').randomBytes(8).toString('hex'))"
```

### 4. Start PostgreSQL with Docker Compose

```bash
docker-compose up -d
```

### 5. Run the application

**Development mode:**

```bash
npm run start:dev
```

**Production mode:**

```bash
npm run build
npm run start:prod
```

The API will be available at `http://localhost:3000`

## API Endpoints

### 1. Initiate Travel Rule Exchange

**POST** `/travel-rule/initiate`

Initiates a new Travel Rule data exchange with encrypted IVMS-101 data.

**Request Body:**

```json
{
  "originator": {
    "name": "John Doe",
    "address": {
      "addressLine": ["123 Main St", "Apt 4B"],
      "city": "New York",
      "country": "US",
      "postalCode": "10001"
    },
    "country": "US",
    "accountNumber": "ACC123456",
    "nationalIdentification": "SSN123456789",
    "customerIdentification": "CUST001"
  },
  "beneficiary": {
    "name": "Jane Smith",
    "address": {
      "addressLine": ["456 Oak Ave"],
      "city": "London",
      "country": "GB",
      "postalCode": "SW1A 1AA"
    },
    "country": "GB",
    "accountNumber": "ACC789012",
    "nationalIdentification": "NI123456"
  },
  "transaction": {
    "amount": 1500,
    "currency": "USD",
    "timestamp": "2024-01-15T10:30:00Z",
    "purpose": "Payment for services",
    "transactionType": "transfer"
  },
  "originatorVasp": "VASP-US-001",
  "beneficiaryVasp": "VASP-GB-001"
}
```

**Response (201 Created):**

```json
{
  "transactionReferenceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "status": "validated",
  "encryptedData": "U2FsdGVkX1+...(base64 encrypted data)",
  "validations": {
    "passed": 3,
    "warnings": 1,
    "failed": 0
  },
  "warnings": [
    {
      "validationType": "amount_limit",
      "result": "warning",
      "reason": "Transaction exceeds reporting threshold of 1000 USD"
    }
  ],
  "createdAt": "2024-01-15T10:30:01.234Z"
}
```

**Error Response (422 Unprocessable Entity):**

```json
{
  "statusCode": 422,
  "error": "Policy Violation",
  "message": "Policy validation failed",
  "violations": [
    {
      "validationType": "country_restriction",
      "result": "failed",
      "reason": "Originator country KP is sanctioned"
    }
  ]
}
```

### 2. Respond to Travel Rule Exchange

**POST** `/travel-rule/respond`

Responds to an existing Travel Rule exchange request.

**Request Body:**

```json
{
  "transactionReferenceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "responseStatus": "accepted",
  "encryptedData": "U2FsdGVkX1+...(base64 encrypted data)",
  "reason": "Transaction approved after review",
  "respondingVasp": "VASP-GB-001"
}
```

**Response (200 OK):**

```json
{
  "transactionReferenceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "status": "completed",
  "responseStatus": "accepted",
  "decryptedResponseData": {
    "originator": { "name": "John Doe", ... },
    "beneficiary": { "name": "Jane Smith", ... },
    "transaction": { "amount": 1500, ... }
  },
  "updatedAt": "2024-01-15T10:35:22.456Z"
}
```

**Response Status Options:**
- `accepted` - Transaction approved (status → completed)
- `rejected` - Transaction rejected (status → rejected)
- `pending` - Requires additional validation (status → pending_validation)

### 3. Get Transaction Details

**GET** `/travel-rule/transaction/:referenceId`

Retrieves transaction details and validation history.

**Response (200 OK):**

```json
{
  "referenceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "originatorVasp": "VASP-US-001",
  "beneficiaryVasp": "VASP-GB-001",
  "amount": 1500,
  "currency": "USD",
  "status": "completed",
  "validations": [
    {
      "type": "amount_limit",
      "result": "warning",
      "reason": "Transaction exceeds reporting threshold",
      "metadata": { "threshold": 1000 },
      "createdAt": "2024-01-15T10:30:01.234Z"
    },
    {
      "type": "country_restriction",
      "result": "passed",
      "reason": "No country restrictions found",
      "createdAt": "2024-01-15T10:30:01.234Z"
    }
  ],
  "dataRecords": 2,
  "createdAt": "2024-01-15T10:30:01.234Z",
  "updatedAt": "2024-01-15T10:35:22.456Z"
}
```

## Policy Validation Rules

### 1. Amount Limits

- **Reporting Threshold**: ≥ $1,000 USD (Warning)
- **High-Risk Threshold**: ≥ $10,000 USD (Warning + Enhanced Due Diligence)
- **Zero/Negative**: Rejected

### 2. Country Restrictions

Sanctioned countries (transactions rejected):
- **KP** - North Korea
- **IR** - Iran
- **SY** - Syria
- **CU** - Cuba

### 3. Data Completeness

**Required Fields:**
- Originator: name, accountNumber, country, address (addressLine, city, country)
- Beneficiary: name, accountNumber, country, address (addressLine, city, country)
- Transaction: amount, currency, timestamp

**Recommended Fields (warnings if missing):**
- nationalIdentification (originator & beneficiary)
- transaction purpose

## Database Schema

### Transactions Table

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| reference_id | VARCHAR | Unique transaction reference |
| originator_vasp | VARCHAR | Originating VASP identifier |
| beneficiary_vasp | VARCHAR | Beneficiary VASP identifier |
| amount | DECIMAL(20,8) | Transaction amount |
| currency | VARCHAR(10) | Currency code |
| status | ENUM | Transaction status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

**Status Values:** `initiated`, `pending_validation`, `validated`, `rejected`, `responded`, `completed`, `failed`

### Travel Rule Data Table

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| transaction_id | UUID | Foreign key to transactions |
| encrypted_ivms_data | TEXT | Encrypted IVMS-101 data |
| encryption_key_id | VARCHAR | Key identifier |
| encryption_metadata | TEXT | Encryption metadata (JSON) |
| created_at | TIMESTAMP | Creation timestamp |

### Policy Validations Table

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| transaction_id | UUID | Foreign key to transactions |
| validation_type | ENUM | Type of validation |
| result | ENUM | Validation result |
| reason | TEXT | Validation reason/details |
| metadata | JSONB | Additional metadata |
| created_at | TIMESTAMP | Creation timestamp |

**Validation Types:** `amount_limit`, `country_restriction`, `data_completeness`, `sanctions_check`

**Validation Results:** `passed`, `failed`, `warning`

## Security Considerations

### 1. Encryption

- **Algorithm**: AES-256-CBC
- **Key Management**: Environment-based (use key management service in production)
- **Data at Rest**: All IVMS data encrypted before storage

### 2. Input Validation

- Class-validator for DTO validation
- Type checking and transformation
- SQL injection prevention via TypeORM parameterization

### 3. Error Handling

- Global exception filter
- Sanitized error messages (no sensitive data in responses)
- Stack traces only in development mode

### 4. Logging

- All requests/responses logged
- Audit trail for policy validations
- Error logging with context

## Testing

### Run Unit Tests

```bash
npm run test
```

### Run E2E Tests

```bash
npm run test:e2e
```

### Run Tests with Coverage

```bash
npm run test:cov
```

### Test Coverage

The project includes comprehensive tests:
- ✅ Encryption service (encrypt/decrypt/validate)
- ✅ Policy validation service (all validation types)
- ✅ E2E API tests (initiate, respond, get transaction)
- ✅ Error handling and edge cases

## Development

### Project Structure

```
src/
├── config/              # Configuration files
│   └── database.config.ts
├── controllers/         # API controllers
│   └── travel-rule.controller.ts
├── dto/                 # Data Transfer Objects
│   ├── initiate.dto.ts
│   └── respond.dto.ts
├── entities/            # TypeORM entities
│   ├── transaction.entity.ts
│   ├── travel-rule-data.entity.ts
│   └── policy-validation.entity.ts
├── exceptions/          # Custom exceptions
│   ├── encryption.exception.ts
│   ├── policy-violation.exception.ts
│   └── validation.exception.ts
├── filters/             # Exception filters
│   └── http-exception.filter.ts
├── interfaces/          # TypeScript interfaces
│   └── ivms-101.interface.ts
├── modules/             # NestJS modules
│   └── travel-rule.module.ts
├── services/            # Business logic
│   ├── encryption.service.ts
│   ├── policy-validation.service.ts
│   └── travel-rule.service.ts
├── app.module.ts        # Root module
└── main.ts              # Application entry point
```

### Code Quality

```bash
# Linting
npm run lint

# Format code
npm run format

# Build
npm run build
```

## Deployment

### Production Considerations

1. **Environment Variables**
   - Use secure key management service (AWS KMS, Azure Key Vault, etc.)
   - Never commit `.env` files to version control

2. **Database**
   - Use managed PostgreSQL (AWS RDS, Azure Database, etc.)
   - Enable SSL connections
   - Regular backups

3. **Security**
   - Enable rate limiting
   - Use HTTPS only
   - Implement authentication/authorization
   - Regular security audits

4. **Monitoring**
   - Application performance monitoring (APM)
   - Log aggregation (ELK, Splunk, etc.)
   - Alerting for policy violations

### Docker Deployment

```bash
# Build image
docker build -t travel-rule-api .

# Run container
docker run -p 3000:3000 --env-file .env travel-rule-api
```

## API Usage Examples

### Using cURL

**Initiate Transaction:**

```bash
curl -X POST http://localhost:3000/travel-rule/initiate \
  -H "Content-Type: application/json" \
  -d '{
    "originator": {
      "name": "John Doe",
      "address": {
        "addressLine": ["123 Main St"],
        "city": "New York",
        "country": "US"
      },
      "country": "US",
      "accountNumber": "ACC123"
    },
    "beneficiary": {
      "name": "Jane Smith",
      "address": {
        "addressLine": ["456 Oak Ave"],
        "city": "London",
        "country": "GB"
      },
      "country": "GB",
      "accountNumber": "ACC456"
    },
    "transaction": {
      "amount": 500,
      "currency": "USD",
      "timestamp": "2024-01-15T10:00:00Z"
    },
    "originatorVasp": "VASP-US-001",
    "beneficiaryVasp": "VASP-GB-001"
  }'
```

**Get Transaction:**

```bash
curl http://localhost:3000/travel-rule/transaction/YOUR-REFERENCE-ID
```

## Postman Collection

Import the included `Travel-Rule-API.postman_collection.json` into Postman for easy API testing.

## License

MIT

## Support

For issues, questions, or contributions, please contact the development team.

