# Kafka Traceability Setup Guide

This document describes the Kafka-based traceability system implemented in the Travel Rule API.

## Overview

The Travel Rule API now includes comprehensive audit trail capabilities using Apache Kafka for distributed event streaming and traceability.

## Architecture

### Components

1. **Kafka Producer Service** - Sends audit events to Kafka topics
2. **Kafka Consumer Service** - Consumes events and stores them in PostgreSQL
3. **Audit Service** - High-level service for logging business events
4. **Audit Trail Entity** - Database entity for storing audit events
5. **Audit Controller** - REST API for querying audit data

### Topics

The system uses the following Kafka topics:

- `travel-rule.audit-trail` - Main audit trail events
- `travel-rule.transactions` - Transaction-specific events
- `travel-rule.policy-validations` - Policy validation events

## Components

### 1. Audit Trail Entity

Located at: `src/entities/audit-trail.entity.ts`

Stores audit events with the following key fields:
- `transactionId` - Internal transaction ID
- `referenceId` - External reference ID
- `eventType` - Type of audit event
- `severity` - Event severity (INFO, WARNING, ERROR, CRITICAL)
- `description` - Human-readable description
- `metadata` - Additional event data
- `kafkaOffset`, `kafkaPartition` - Kafka tracking information

### 2. Audit Event Types

```typescript
enum AuditEventType {
  TRANSACTION_INITIATED = 'transaction_initiated',
  TRANSACTION_VALIDATED = 'transaction_validated',
  TRANSACTION_ENCRYPTED = 'transaction_encrypted',
  TRANSACTION_RESPONDED = 'transaction_responded',
  TRANSACTION_COMPLETED = 'transaction_completed',
  TRANSACTION_REJECTED = 'transaction_rejected',
  TRANSACTION_FAILED = 'transaction_failed',
  POLICY_VALIDATION = 'policy_validation',
  ENCRYPTION_PERFORMED = 'encryption_performed',
  DECRYPTION_PERFORMED = 'decryption_performed',
  DATA_ACCESSED = 'data_accessed',
  ERROR_OCCURRED = 'error_occurred',
}
```

### 3. Kafka Producer Service

Located at: `src/services/kafka-producer.service.ts`

**Key Methods:**
- `sendAuditEvent(event)` - Sends audit event to Kafka
- `sendTransactionEvent(referenceId, eventType, data)` - Sends transaction event
- `sendPolicyValidationEvent(transactionId, validationType, result)` - Sends policy validation event
- `sendBatch(records)` - Sends multiple messages in batch

### 4. Kafka Consumer Service

Located at: `src/services/kafka-consumer.service.ts`

Automatically consumes messages from Kafka topics and stores them in PostgreSQL.

**Key Methods:**
- `getAuditTrail(referenceId)` - Retrieves audit trail by reference ID
- `getAuditTrailByTransactionId(transactionId)` - Retrieves by transaction ID
- `getAuditTrailByEventType(eventType, limit)` - Retrieves by event type
- `getRecentAuditEvents(limit)` - Retrieves recent events

### 5. Audit Service

Located at: `src/services/audit.service.ts`

High-level service providing convenient methods for logging business events:

- `logTransactionInitiated()` - Log transaction initiation
- `logTransactionValidated()` - Log validation results
- `logEncryptionPerformed()` - Log encryption events
- `logDecryptionPerformed()` - Log decryption events
- `logTransactionCompleted()` - Log transaction completion
- `logTransactionRejected()` - Log rejection
- `logTransactionFailed()` - Log failures
- `logPolicyValidation()` - Log policy validations
- `logDataAccessed()` - Log data access
- `logError()` - Log errors

## API Endpoints

### Get Audit Trail by Reference ID

```http
GET /audit/transaction/:referenceId
```

**Response:**
```json
{
  "referenceId": "uuid",
  "events": [
    {
      "id": "uuid",
      "eventType": "transaction_initiated",
      "severity": "info",
      "description": "Transaction initiated: 1000 USD",
      "createdAt": "2025-11-12T10:00:00Z",
      "metadata": { ... }
    }
  ],
  "totalEvents": 5
}
```

### Get Audit Events by Type

```http
GET /audit/events?type=transaction_initiated&limit=100
```

**Query Parameters:**
- `type` - Event type (optional)
- `limit` - Maximum number of events (default: 100)

### Get Recent Audit Events

```http
GET /audit/recent?limit=50
```

### Get Available Event Types

```http
GET /audit/event-types
```

## Configuration

### Environment Variables

Add these to your `.env` file:

```env
# Kafka Configuration
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=travel-rule-service
KAFKA_GROUP_ID=travel-rule-consumer-group

# Kafka Topics
KAFKA_AUDIT_TRAIL_TOPIC=travel-rule.audit-trail
KAFKA_TRANSACTIONS_TOPIC=travel-rule.transactions
KAFKA_POLICY_VALIDATIONS_TOPIC=travel-rule.policy-validations

# Kafka Connection Settings
KAFKA_CONNECTION_TIMEOUT=3000
KAFKA_REQUEST_TIMEOUT=30000
KAFKA_INITIAL_RETRY_TIME=100
KAFKA_RETRIES=8
KAFKA_MAX_RETRY_TIME=30000
```

## Running the System

### 1. Start Kafka with Docker Compose

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (port 5432)
- Zookeeper (port 2181)
- Kafka (port 9092)

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run start:prod
```

### 4. Verify Kafka Connection

Check the logs for:
```
[KafkaProducerService] Kafka producer connected successfully
[KafkaConsumerService] Kafka consumer connected successfully
[KafkaConsumerService] Subscribed to Kafka topic: travel-rule.audit-trail
```

## Integration in Travel Rule Service

The `TravelRuleService` has been enhanced with audit logging at key points:

1. **Transaction Initiation** - Logs when a new transaction is initiated
2. **Policy Validation** - Logs each policy validation result
3. **Encryption/Decryption** - Logs encryption and decryption operations
4. **Response Processing** - Logs transaction responses
5. **Transaction Completion** - Logs final transaction status
6. **Error Handling** - Logs all errors and failures
7. **Data Access** - Logs when transaction data is accessed

## Monitoring and Debugging

### View Kafka Topics

```bash
# List topics
docker exec -it travel-rule-kafka kafka-topics --list --bootstrap-server localhost:9092

# View topic details
docker exec -it travel-rule-kafka kafka-topics --describe --topic travel-rule.audit-trail --bootstrap-server localhost:9092
```

### Consume Messages from CLI

```bash
docker exec -it travel-rule-kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic travel-rule.audit-trail \
  --from-beginning
```

### Check Consumer Group Status

```bash
docker exec -it travel-rule-kafka kafka-consumer-groups \
  --bootstrap-server localhost:9092 \
  --group travel-rule-consumer-group \
  --describe
```

## Benefits

1. **Complete Traceability** - Every transaction event is logged
2. **Distributed Architecture** - Kafka enables horizontal scaling
3. **Decoupled System** - Audit logging doesn't affect business logic
4. **Persistent Storage** - Events stored in both Kafka and PostgreSQL
5. **Real-time Processing** - Events processed as they occur
6. **Compliance** - Meets regulatory audit requirements
7. **Debugging** - Easy to trace transaction flow and identify issues

## Performance Considerations

- Kafka messages are sent asynchronously
- Audit failures don't interrupt business operations
- Consumer processes events in the background
- Database writes are batched where possible
- Proper indexing on audit_trail table for fast queries

## Security Considerations

- Kafka connections should use SSL/TLS in production
- SASL authentication should be enabled
- Audit data contains sensitive transaction information
- Access to audit endpoints should be restricted
- Consider data retention policies for audit logs

## Future Enhancements

- Add Kafka Streams for real-time analytics
- Implement event replay capabilities
- Add GraphQL API for complex audit queries
- Integrate with monitoring tools (Prometheus, Grafana)
- Add alert system for critical events
- Implement data archival strategies

