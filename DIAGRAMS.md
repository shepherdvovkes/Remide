# Travel Rule API - Структурные Диаграммы

## 1. Общая Архитектура Системы

```mermaid
graph TB
    subgraph "Client Layer"
        CLIENT[Client/Postman]
    end

    subgraph "Presentation Layer"
        CONTROLLER[TravelRuleController]
        FILTER[HttpExceptionFilter]
        PIPES[ValidationPipe]
    end

    subgraph "Application Layer"
        SERVICE[TravelRuleService]
        ENCRYPTION[EncryptionService]
        POLICY[PolicyValidationService]
    end

    subgraph "Domain Layer"
        ENTITIES[Entities]
        INTERFACES[IVMS-101 Interfaces]
        EXCEPTIONS[Custom Exceptions]
    end

    subgraph "Infrastructure Layer"
        DB[(PostgreSQL Database)]
        LOGGER[Winston Logger]
        CONFIG[Configuration]
    end

    CLIENT -->|HTTP Request| CONTROLLER
    CONTROLLER -->|Validate| PIPES
    CONTROLLER -->|Business Logic| SERVICE
    SERVICE -->|Encrypt/Decrypt| ENCRYPTION
    SERVICE -->|Validate Policy| POLICY
    SERVICE -->|Persist| DB
    SERVICE -->|Log| LOGGER
    CONTROLLER -->|Handle Errors| FILTER
    FILTER -->|Log Errors| LOGGER

    style CLIENT fill:#e1f5ff,color:#000
    style CONTROLLER fill:#fff4e1,color:#000
    style SERVICE fill:#e8f5e9,color:#000
    style DB fill:#f3e5f5,color:#000
    style LOGGER fill:#fce4ec,color:#000
```

## 2. Структура Модулей и Зависимостей

```mermaid
graph LR
    subgraph "AppModule"
        APP[App Module]
    end

    subgraph "ConfigModule"
        CONFIG[Config Module<br/>Global]
    end

    subgraph "TypeORM Module"
        ORM[TypeORM Module<br/>Database Connection]
    end

    subgraph "TravelRuleModule"
        CONTROLLER[TravelRuleController]
        SERVICE[TravelRuleService]
        ENCRYPT[EncryptionService]
        POLICY[PolicyValidationService]
        
        ENTITY1[Transaction Entity]
        ENTITY2[TravelRuleData Entity]
        ENTITY3[PolicyValidation Entity]
    end

    APP --> CONFIG
    APP --> ORM
    APP --> CONTROLLER

    CONTROLLER --> SERVICE
    SERVICE --> ENCRYPT
    SERVICE --> POLICY
    SERVICE --> ENTITY1
    SERVICE --> ENTITY2
    SERVICE --> ENTITY3

    ORM -.-> ENTITY1
    ORM -.-> ENTITY2
    ORM -.-> ENTITY3

    style APP fill:#ff6b6b,color:#000
    style CONFIG fill:#4ecdc4,color:#000
    style ORM fill:#45b7d1,color:#000
    style CONTROLLER fill:#96ceb4,color:#000
    style SERVICE fill:#ffeaa7,color:#000
    style ENCRYPT fill:#dfe6e9,color:#000
    style POLICY fill:#fdcb6e,color:#000
```

## 3. Поток Данных: Инициация Транзакции (Initiate)

```mermaid
sequenceDiagram
    participant Client
    participant Controller as TravelRuleController
    participant Service as TravelRuleService
    participant Policy as PolicyValidationService
    participant Encryption as EncryptionService
    participant DB as PostgreSQL

    Client->>Controller: POST /travel-rule/initiate<br/>(IVMS-101 Data)
    
    activate Controller
    Controller->>Controller: Validate DTO<br/>(class-validator)
    
    Controller->>Service: initiate(initiateDto)
    activate Service
    
    Service->>Service: Build IVMS Data Structure
    
    Service->>Policy: validateAll(ivmsData)
    activate Policy
    Policy->>Policy: validateAmountLimits()
    Policy->>Policy: validateCountryRestrictions()
    Policy->>Policy: validateDataCompleteness()
    Policy-->>Service: ValidationResults[]
    deactivate Policy
    
    alt Has Failures
        Service-->>Controller: throw PolicyViolationException
        Controller-->>Client: 422 Policy Violation
    else No Failures
        Service->>DB: Create Transaction
        DB-->>Service: Transaction Entity
        
        Service->>Encryption: encrypt(ivmsData)
        activate Encryption
        Encryption->>Encryption: AES-256-CBC Encrypt
        Encryption-->>Service: {encryptedData, keyId}
        deactivate Encryption
        
        Service->>DB: Store TravelRuleData
        Service->>DB: Store PolicyValidations
        
        Service-->>Controller: InitiateResponse
        deactivate Service
        Controller-->>Client: 201 Created<br/>{referenceId, status, encryptedData}
        deactivate Controller
    end
```

## 4. Поток Данных: Ответ на Транзакцию (Respond)

```mermaid
sequenceDiagram
    participant Client
    participant Controller as TravelRuleController
    participant Service as TravelRuleService
    participant Encryption as EncryptionService
    participant DB as PostgreSQL

    Client->>Controller: POST /travel-rule/respond<br/>{referenceId, status, encryptedData}
    
    activate Controller
    Controller->>Controller: Validate DTO
    
    Controller->>Service: respond(respondDto)
    activate Service
    
    Service->>DB: Find Transaction<br/>by referenceId
    
    alt Transaction Not Found
        DB-->>Service: null
        Service-->>Controller: throw NotFoundException
        Controller-->>Client: 404 Not Found
    else Transaction Found
        DB-->>Service: Transaction Entity
        
        Service->>Service: Validate Status<br/>(not completed/failed)
        
        Service->>Encryption: decrypt(encryptedData)
        activate Encryption
        
        alt Decryption Failed
            Encryption-->>Service: throw EncryptionException
            Service->>DB: Update Status to FAILED
            Service-->>Controller: throw ValidationException
            Controller-->>Client: 400 Invalid Data
        else Decryption Success
            Encryption-->>Service: Decrypted Data
            deactivate Encryption
            
            Service->>Service: Update Transaction Status<br/>(based on response)
            Service->>DB: Save Transaction
            Service->>DB: Store Response Data
            
            Service-->>Controller: RespondResponse
            deactivate Service
            Controller-->>Client: 200 OK<br/>{referenceId, status, decryptedData}
            deactivate Controller
        end
    end
```

## 5. Схема Базы Данных

```mermaid
erDiagram
    TRANSACTIONS ||--o{ TRAVEL_RULE_DATA : contains
    TRANSACTIONS ||--o{ POLICY_VALIDATIONS : has

    TRANSACTIONS {
        uuid id PK
        varchar reference_id UK "Unique Reference"
        varchar originator_vasp
        varchar beneficiary_vasp
        decimal amount
        varchar currency
        enum status "Transaction Status"
        timestamp created_at
        timestamp updated_at
    }

    TRAVEL_RULE_DATA {
        uuid id PK
        uuid transaction_id FK
        text encrypted_ivms_data "AES-256 Encrypted"
        varchar encryption_key_id
        text encryption_metadata "JSON Metadata"
        timestamp created_at
    }

    POLICY_VALIDATIONS {
        uuid id PK
        uuid transaction_id FK
        enum validation_type "amount_limit | country_restriction | etc"
        enum result "passed | failed | warning"
        text reason
        jsonb metadata "Additional Data"
        timestamp created_at
    }
```

## 6. Структура Классов Services

```mermaid
classDiagram
    class TravelRuleService {
        -transactionRepository: Repository~Transaction~
        -travelRuleDataRepository: Repository~TravelRuleData~
        -policyValidationRepository: Repository~PolicyValidation~
        -encryptionService: EncryptionService
        -policyValidationService: PolicyValidationService
        +initiate(dto: InitiateDto) Promise~InitiateResponse~
        +respond(dto: RespondDto) Promise~RespondResponse~
        +getTransaction(referenceId: string) Promise~TransactionDetails~
    }

    class EncryptionService {
        -encryptionKey: string
        -iv: string
        +encrypt(data: any) EncryptedResult
        +decrypt(encryptedData: string) any
        +validateEncryptedData(data: string) boolean
    }

    class PolicyValidationService {
        -sanctionedCountries: string[]
        -HIGH_RISK_AMOUNT: number
        -REPORTING_THRESHOLD: number
        +validateAll(ivmsData: IVMSData) Promise~ValidationResultDetail[]~
        -validateAmountLimits(ivmsData: IVMSData) ValidationResultDetail
        -validateCountryRestrictions(ivmsData: IVMSData) ValidationResultDetail[]
        -validateDataCompleteness(ivmsData: IVMSData) ValidationResultDetail
        +hasFailures(results: ValidationResultDetail[]) boolean
        +getFailures(results: ValidationResultDetail[]) ValidationResultDetail[]
        +getWarnings(results: ValidationResultDetail[]) ValidationResultDetail[]
    }

    TravelRuleService --> EncryptionService : uses
    TravelRuleService --> PolicyValidationService : uses
```

## 7. Структура DTO и Validation

```mermaid
classDiagram
    class InitiateDto {
        +originator: OriginatorDto
        +beneficiary: BeneficiaryDto
        +transaction: TransactionDto
        +originatorVasp: string
        +beneficiaryVasp: string
    }

    class OriginatorDto {
        +name: string
        +address: AddressDto
        +country: string
        +accountNumber: string
        +nationalIdentification?: string
        +customerIdentification?: string
    }

    class BeneficiaryDto {
        +name: string
        +address: AddressDto
        +country: string
        +accountNumber: string
        +nationalIdentification?: string
        +customerIdentification?: string
    }

    class TransactionDto {
        +amount: number
        +currency: string
        +timestamp: string
        +purpose?: string
        +transactionType?: string
    }

    class AddressDto {
        +addressLine: string[]
        +city: string
        +country: string
        +postalCode?: string
    }

    class RespondDto {
        +transactionReferenceId: string
        +responseStatus: ResponseStatus
        +encryptedData: string
        +reason?: string
        +respondingVasp?: string
    }

    InitiateDto --> OriginatorDto
    InitiateDto --> BeneficiaryDto
    InitiateDto --> TransactionDto
    OriginatorDto --> AddressDto
    BeneficiaryDto --> AddressDto
```

## 8. Exception Handling Flow

```mermaid
graph TB
    REQUEST[HTTP Request] --> CONTROLLER[Controller Method]
    
    CONTROLLER --> SERVICE[Service Method]
    
    SERVICE --> ERROR_CHECK{Error Occurred?}
    
    ERROR_CHECK -->|Policy Violation| POLICY_EX[PolicyViolationException<br/>HTTP 422]
    ERROR_CHECK -->|Encryption Error| ENCRYPT_EX[EncryptionException<br/>HTTP 500]
    ERROR_CHECK -->|Validation Error| VALID_EX[ValidationException<br/>HTTP 400]
    ERROR_CHECK -->|Not Found| NOT_FOUND_EX[NotFoundException<br/>HTTP 404]
    ERROR_CHECK -->|Other Error| GENERIC_EX[HttpException<br/>HTTP 500]
    ERROR_CHECK -->|Success| SUCCESS[Return Response]
    
    POLICY_EX --> FILTER[HttpExceptionFilter]
    ENCRYPT_EX --> FILTER
    VALID_EX --> FILTER
    NOT_FOUND_EX --> FILTER
    GENERIC_EX --> FILTER
    
    FILTER --> LOG[Winston Logger]
    FILTER --> FORMAT[Format Error Response]
    FORMAT --> CLIENT_ERROR[Error Response to Client]
    
    SUCCESS --> CLIENT_SUCCESS[Success Response to Client]

    style ERROR_CHECK fill:#fff4e1,color:#000
    style FILTER fill:#ffe0e0,color:#000
    style LOG fill:#e1f5ff,color:#000
    style CLIENT_ERROR fill:#ffcccc,color:#000
    style CLIENT_SUCCESS fill:#ccffcc,color:#000
```

## 9. Policy Validation Logic

```mermaid
graph TB
    START[Start Policy Validation] --> IVMS[Receive IVMS Data]
    
    IVMS --> PARALLEL{Run All Validations}
    
    PARALLEL --> AMOUNT[Amount Limit Check]
    PARALLEL --> COUNTRY[Country Restriction Check]
    PARALLEL --> COMPLETE[Data Completeness Check]
    
    AMOUNT --> AMOUNT_RESULT{Amount Status}
    AMOUNT_RESULT -->|≤ 0| AMOUNT_FAIL[FAILED: Invalid Amount]
    AMOUNT_RESULT -->|≥ $10,000| AMOUNT_WARN_HIGH[WARNING: High Risk]
    AMOUNT_RESULT -->|≥ $1,000| AMOUNT_WARN_REP[WARNING: Reporting Required]
    AMOUNT_RESULT -->|< $1,000| AMOUNT_PASS[PASSED: Normal]
    
    COUNTRY --> COUNTRY_CHECK{Check Countries}
    COUNTRY_CHECK -->|In Sanctions List| COUNTRY_FAIL[FAILED: Sanctioned Country]
    COUNTRY_CHECK -->|Not Sanctioned| COUNTRY_PASS[PASSED: No Restrictions]
    
    COMPLETE --> COMPLETE_CHECK{Check Fields}
    COMPLETE_CHECK -->|Missing Required| COMPLETE_FAIL[FAILED: Missing Required]
    COMPLETE_CHECK -->|Missing Recommended| COMPLETE_WARN[WARNING: Missing Recommended]
    COMPLETE_CHECK -->|All Present| COMPLETE_PASS[PASSED: Complete]
    
    AMOUNT_FAIL --> COLLECT[Collect Results]
    AMOUNT_WARN_HIGH --> COLLECT
    AMOUNT_WARN_REP --> COLLECT
    AMOUNT_PASS --> COLLECT
    COUNTRY_FAIL --> COLLECT
    COUNTRY_PASS --> COLLECT
    COMPLETE_FAIL --> COLLECT
    COMPLETE_WARN --> COLLECT
    COMPLETE_PASS --> COLLECT
    
    COLLECT --> CHECK_FAIL{Has Failures?}
    CHECK_FAIL -->|Yes| REJECT[Throw PolicyViolationException]
    CHECK_FAIL -->|No| ACCEPT[Return Results with Warnings]
    
    style AMOUNT_FAIL fill:#ffcccc,color:#000
    style COUNTRY_FAIL fill:#ffcccc,color:#000
    style COMPLETE_FAIL fill:#ffcccc,color:#000
    style AMOUNT_WARN_HIGH fill:#fff4cc,color:#000
    style AMOUNT_WARN_REP fill:#fff4cc,color:#000
    style COMPLETE_WARN fill:#fff4cc,color:#000
    style AMOUNT_PASS fill:#ccffcc,color:#000
    style COUNTRY_PASS fill:#ccffcc,color:#000
    style COMPLETE_PASS fill:#ccffcc,color:#000
    style REJECT fill:#ff6b6b,color:#000
    style ACCEPT fill:#51cf66,color:#000
```

## 10. Encryption Process Flow

```mermaid
graph LR
    subgraph "Encryption Process"
        INPUT[Plain IVMS Data] --> STRINGIFY[JSON.stringify]
        STRINGIFY --> GENERATE_ID[Generate UUID Key ID]
        GENERATE_ID --> KEY[Load Encryption Key - 32 bytes]
        KEY --> IV[Load IV - 16 bytes]
        IV --> AES[AES-256-CBC Encrypt]
        AES --> BASE64[Base64 Encode]
        BASE64 --> METADATA[Create Metadata]
        METADATA --> OUTPUT[Return Result]
    end

    subgraph "Decryption Process"
        ENCRYPTED[Encrypted Data] --> VALIDATE[Validate Format]
        VALIDATE --> LOAD_KEY[Load Encryption Key]
        LOAD_KEY --> LOAD_IV[Load IV]
        LOAD_IV --> DECRYPT[AES-256-CBC Decrypt]
        DECRYPT --> UTF8[Convert to UTF-8]
        UTF8 --> PARSE[JSON.parse]
        PARSE --> RETURN[Return Plain Data]
    end

    style AES fill:#4ecdc4,color:#000
    style DECRYPT fill:#ff6b6b,color:#000
    style OUTPUT fill:#51cf66,color:#000
    style RETURN fill:#51cf66,color:#000
```

## 11. Transaction Status State Machine

```mermaid
stateDiagram-v2
    [*] --> initiated: POST /initiate

    initiated --> pending_validation: Start Validation
    pending_validation --> validated: All Checks Pass
    pending_validation --> rejected: Validation Failed
    
    validated --> responded: Receive Response
    
    responded --> completed: Response ACCEPTED
    responded --> rejected: Response REJECTED
    responded --> pending_validation: Response PENDING
    
    validated --> failed: System Error
    responded --> failed: System Error
    
    completed --> [*]
    rejected --> [*]
    failed --> [*]

    note right of validated
        Transaction encrypted
        Ready for response
    end note

    note right of completed
        Final successful state
        All validations passed
    end note

    note right of rejected
        Final rejected state
        Policy violation or
        Business rejection
    end note
```

## 12. Файловая Структура Проекта

```mermaid
graph TB
    ROOT[travel-rule-api/]
    
    ROOT --> SRC[src/]
    ROOT --> TEST[test/]
    ROOT --> LOGS[logs/]
    ROOT --> CONFIG_FILES[Configuration Files]
    
    SRC --> CONTROLLERS[controllers/]
    SRC --> SERVICES[services/]
    SRC --> ENTITIES[entities/]
    SRC --> DTO[dto/]
    SRC --> EXCEPTIONS[exceptions/]
    SRC --> FILTERS[filters/]
    SRC --> INTERFACES[interfaces/]
    SRC --> MODULES[modules/]
    SRC --> CONFIG[config/]
    SRC --> MAIN[main.ts & app.module.ts]
    
    CONTROLLERS --> CTRL_FILE[travel-rule.controller.ts]
    
    SERVICES --> SRV_TR[travel-rule.service.ts]
    SERVICES --> SRV_ENC[encryption.service.ts]
    SERVICES --> SRV_POL[policy-validation.service.ts]
    SERVICES --> TESTS[*.spec.ts]
    
    ENTITIES --> ENT_TX[transaction.entity.ts]
    ENTITIES --> ENT_TR[travel-rule-data.entity.ts]
    ENTITIES --> ENT_POL[policy-validation.entity.ts]
    
    DTO --> DTO_INIT[initiate.dto.ts]
    DTO --> DTO_RESP[respond.dto.ts]
    
    EXCEPTIONS --> EX_ENC[encryption.exception.ts]
    EXCEPTIONS --> EX_POL[policy-violation.exception.ts]
    EXCEPTIONS --> EX_VAL[validation.exception.ts]
    
    CONFIG_FILES --> PKG[package.json]
    CONFIG_FILES --> DOCKER[docker-compose.yml]
    CONFIG_FILES --> ENV[.env]
    CONFIG_FILES --> TSCONFIG[tsconfig.json]
    
    TEST --> E2E[travel-rule.e2e-spec.ts]

    style ROOT fill:#e1f5ff,color:#000
    style SRC fill:#fff4e1,color:#000
    style SERVICES fill:#e8f5e9,color:#000
    style ENTITIES fill:#f3e5f5,color:#000
```

---

## Использование Диаграмм

Эти Mermaid диаграммы можно:

1. **Просматривать в GitHub** - GitHub автоматически рендерит Mermaid
2. **Использовать в VS Code** - установите расширение "Markdown Preview Mermaid Support"
3. **Экспортировать** - используйте [Mermaid Live Editor](https://mermaid.live/)
4. **Встраивать в документацию** - большинство документационных платформ поддерживают Mermaid

## Легенда Цветов

- 🔵 Голубой - Клиентский слой / Внешние системы
- 🟡 Жёлтый - Presentation Layer (Controllers, Filters)
- 🟢 Зелёный - Application Layer (Services, Business Logic)
- 🟣 Фиолетовый - Infrastructure Layer (Database, Logger)
- 🔴 Красный - Критические ошибки / Отклонения
- ⚠️ Жёлтый - Предупреждения / Warnings

## Дополнительные Диаграммы

При необходимости можно создать дополнительные диаграммы для:
- Deployment архитектуры
- CI/CD pipeline
- Network диаграммы
- Security flow
- Monitoring infrastructure

