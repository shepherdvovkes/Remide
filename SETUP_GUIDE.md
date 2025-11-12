# Travel Rule API - Quick Setup Guide

This guide will help you get the Travel Rule API running in under 5 minutes.

## Prerequisites

Ensure you have the following installed:
- **Node.js** 18.x or higher ([Download](https://nodejs.org/))
- **Docker Desktop** ([Download](https://www.docker.com/products/docker-desktop/))
- **Git** ([Download](https://git-scm.com/downloads))

## Quick Start

### Step 1: Clone & Install

```bash
# Clone the repository
git clone <repository-url>
cd travel-rule-api

# Install dependencies
npm install
```

### Step 2: Start PostgreSQL

```bash
# Start PostgreSQL in Docker
docker-compose up -d

# Verify it's running
docker-compose ps
```

You should see:
```
NAME                IMAGE                  STATUS
travel-rule-db      postgres:16-alpine     Up
```

### Step 3: Configure Environment

The `.env` file is already configured for local development. **No changes needed!**

But for production, you should:
```bash
# Generate secure encryption key (32 characters)
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"

# Generate secure IV (16 characters)
node -e "console.log(require('crypto').randomBytes(8).toString('hex'))"
```

### Step 4: Start the Application

```bash
# Development mode (with hot reload)
npm run start:dev
```

You should see:
```
Travel Rule API is running on: http://localhost:3000
```

## Verify Installation

### Test with cURL

**1. Initiate a transaction:**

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
      "accountNumber": "ACC123456"
    },
    "beneficiary": {
      "name": "Jane Smith",
      "address": {
        "addressLine": ["456 Oak Ave"],
        "city": "London",
        "country": "GB"
      },
      "country": "GB",
      "accountNumber": "ACC789012"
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

**Expected Response:**
```json
{
  "transactionReferenceId": "a1b2c3d4-...",
  "status": "validated",
  "encryptedData": "U2FsdGVkX1+...",
  "validations": {
    "passed": 3,
    "warnings": 0,
    "failed": 0
  }
}
```

**2. Get transaction details:**

```bash
curl http://localhost:3000/travel-rule/transaction/YOUR-REFERENCE-ID
```

## Using Postman

1. **Import the collection:**
   - Open Postman
   - Click **Import**
   - Select `Travel-Rule-API.postman_collection.json`

2. **Run the requests:**
   - Navigate to "Travel Rule API" collection
   - Run "Initiate Travel Rule Exchange"
   - Run "Get Transaction Details"

The collection includes:
- ✅ Automatic variable population
- ✅ Pre-configured test assertions
- ✅ Multiple test scenarios
- ✅ Error case testing

## Run Tests

```bash
# Unit tests
npm test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## Common Issues & Solutions

### Issue: PostgreSQL won't start

**Solution:**
```bash
# Check if port 5432 is already in use
docker ps

# Stop any existing PostgreSQL containers
docker stop travel-rule-db

# Remove and recreate
docker-compose down
docker-compose up -d
```

### Issue: "ENCRYPTION_KEY must be 32 characters long"

**Solution:**
The `.env` file is pre-configured with valid keys. If you changed them:
```bash
# Ensure ENCRYPTION_KEY is exactly 32 characters
ENCRYPTION_KEY=12345678901234567890123456789012

# Ensure ENCRYPTION_IV is exactly 16 characters
ENCRYPTION_IV=1234567890123456
```

### Issue: Module not found errors

**Solution:**
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
```

### Issue: Database connection refused

**Solution:**
```bash
# Check database is running
docker-compose ps

# Check database logs
docker-compose logs postgres

# Restart database
docker-compose restart
```

## Next Steps

### 1. Explore the API

- Read the full [README.md](README.md)
- Import Postman collection
- Try different test scenarios

### 2. Review the Code

Key files to understand:
- `src/controllers/travel-rule.controller.ts` - API endpoints
- `src/services/travel-rule.service.ts` - Business logic
- `src/services/policy-validation.service.ts` - Compliance rules
- `src/services/encryption.service.ts` - Cryptography

### 3. Run the Tests

```bash
# Watch mode for development
npm run test:watch

# See what's covered
npm run test:cov
open coverage/lcov-report/index.html
```

### 4. Review Architecture

Read [ARCHITECTURE.md](ARCHITECTURE.md) for:
- System design decisions
- Data flow diagrams
- Security considerations
- Scalability patterns

## Development Workflow

### Make a Change

1. Edit source files in `src/`
2. Changes auto-reload (watch mode)
3. Test your changes
4. Run linter: `npm run lint`

### Add a New Feature

1. Create/modify service in `src/services/`
2. Add tests in `src/services/*.spec.ts`
3. Update controller if needed
4. Add E2E tests in `test/*.e2e-spec.ts`
5. Update documentation

### Database Changes

```bash
# After modifying entities, synchronize database
# (in development, synchronize: true is enabled)

# For production, use migrations:
npm run migration:generate -- src/migrations/MigrationName
npm run migration:run
```

## Production Deployment

### Docker Build

```bash
# Build Docker image
docker build -t travel-rule-api:latest .

# Run container
docker run -p 3000:3000 \
  -e DB_HOST=your-db-host \
  -e DB_PASSWORD=your-db-password \
  -e ENCRYPTION_KEY=your-32-char-key \
  travel-rule-api:latest
```

### Environment Configuration

Production checklist:
- ✅ Use managed PostgreSQL (AWS RDS, etc.)
- ✅ Use secrets manager for keys (AWS Secrets Manager, etc.)
- ✅ Enable HTTPS/TLS
- ✅ Set `NODE_ENV=production`
- ✅ Configure proper logging aggregation
- ✅ Set up monitoring/alerting

## Getting Help

### Resources

- **README**: Comprehensive API documentation
- **ARCHITECTURE**: System design and patterns
- **Code Comments**: Inline documentation
- **Tests**: Examples of usage

### Troubleshooting

1. Check application logs in `logs/` directory
2. Review error messages carefully
3. Verify environment configuration
4. Check database connectivity
5. Ensure all dependencies are installed

### Support

For issues or questions:
1. Check documentation first
2. Review closed issues in repository
3. Create a new issue with:
   - Error message
   - Steps to reproduce
   - Environment details
   - Logs (if applicable)

## Summary

You should now have:
- ✅ PostgreSQL running in Docker
- ✅ Application running on http://localhost:3000
- ✅ Successfully tested an API call
- ✅ Postman collection imported (optional)

**Congratulations! You're ready to develop with the Travel Rule API!**

For detailed API documentation, see [README.md](README.md)

For architecture details, see [ARCHITECTURE.md](ARCHITECTURE.md)

