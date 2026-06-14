# 💸 SplitWise Pro — Next-Generation Shared Expense & Balance Settlement Platform

Welcome to **SplitWise Pro**, a premium shared expense management platform that combines classic expense-splitting features with WhatsApp-style real-time group chat, bank statement CSV ingestion, automated anomaly detection, multi-currency support, a two-tier approval workflow, and an immutable audit logging engine.

This repository is structured as a monorepo containing a **Next.js 14** (React 19, Tailwind CSS) frontend and a **Node.js/Express** backend backed by a relational **PostgreSQL** database and the **Prisma ORM**.

---

## 🗺️ 1. Systems Architecture

The system is designed with a decoupled real-time architecture. Client interaction flows either through stateless **HTTP REST endpoints** or full-duplex **WebSockets** (using Socket.io) for live updates.

```mermaid
flowchart TD
    subgraph Client [Frontend Next.js Client]
        UI[React 19 View / Dashboard]
        Redux[Redux Toolkit & RTK Query]
        SocketClient[Socket.io Client]
    end

    subgraph API_Gateway [API & Real-time Layer]
        HTTP_Proxy[Express API Routes]
        SocketServer[Socket.io Server]
        Auth_Middleware[JWT Auth Middleware]
    end

    subgraph Backend_Services [Backend Service Layer]
        Auth_Service[Auth Service]
        Expense_Service[Expense & Split Service]
        Settlement_Service[Settlement Engine]
        Import_Service[CSV Memory Ingestion]
        Audit_Service[Audit Log Engine]
    end

    subgraph Storage [Database Layer]
        PrismaORM[Prisma Client]
        NeonDB[(Neon PostgreSQL Database)]
    end

    %% Client Interactions
    UI --> Redux
    Redux -->|HTTP REST| HTTP_Proxy
    UI -->|Bi-directional| SocketClient
    SocketClient <-->|WebSockets| SocketServer

    %% API Gateway Logic
    HTTP_Proxy --> Auth_Middleware
    Auth_Middleware --> Backend_Services
    SocketServer --> Backend_Services

    %% Services to DB
    Backend_Services --> PrismaORM
    PrismaORM --> NeonDB
```

### 📥 In-Memory CSV Ingest pipeline
The CSV statement parsing pipeline is strictly bound to server memory for maximum security and performance.

```mermaid
flowchart LR
    CSV[CSV Statement File] -->|Upload Buffer| Controller[Import Controller]
    Controller -->|Buffer| Parse[csv-parse in Memory]
    Parse -->|JSON Rows| Validate[Anomaly Detection Engine]
    Validate -->|Analyze DB Context| DB_Check{Database Checks}
    DB_Check -->|Exhaustive Audit| Row_Save[Create ImportRow Records]
    Row_Save -->|Status: REVIEW| UI_Review[Interactive Wizard UI]
```

---

## ⚡ 2. Core Features

### ⚖️ 1. Multi-Currency Split Calculator
*   **Equal Splits:** Divides the amount equally among all selected group members.
*   **Exact Splits:** Users specify exact monetary amounts for each member.
*   **Percentage Splits:** Splits using percentages totaling exactly 100%.
*   **Share Splits:** Allocates amounts proportionally based on weighted shares (e.g., 2 shares for A, 1 share for B).
*   **Live Currency Conversion:** Supports 9 currencies with conversion rates powered by seed database calculations.

### 🧹 2. In-Memory CSV Ingestion & Data Cleaning
Anomalies are scanned automatically upon statement upload. The user handles them in an interactive multi-step wizard:
*   **Missing Fields / Negative Amounts:** Highlighted and corrected on-screen.
*   **Duplicates:** Scanned against both existing database entries and current CSV rows to prevent double-charging.
*   **Timeline Violations:** Alerts if expenses predate joining or postdate leaving timestamps.

### 💬 3. WhatsApp-Style Real-time Chat
*   Full-duplex real-time messages within the group chatroom.
*   Interactive **Expense & Settlement References** inside chat streams so users can click to view specific ledger items.
*   Typing indicators, message read receipts, and system alerts (e.g., *"Suresh created a new expense"*).

### 🗳️ 4. Two-Tier Approval & Dispute Engine
*   **Settlement Approvals:** Logged payments require group votes before balances are cleared. If any member disputes, the settlement locks.
*   **Statement Approvals:** Bank statements can be uploaded to request group review and require an Admin commit signature.
*   **Audit-Proof:** Immutable ledger with historical detail views.

---

## 🗄️ 3. Database Design (Entity-Relationship Diagram)

The database schema is fully normalized in PostgreSQL, using explicit relationships and indexes for fast balance aggregation. The source file is located at [schema.prisma](file:///e:/splitwise/backend/prisma/schema.prisma).

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : "authenticates via"
    USER ||--o{ GROUP_MEMBER : "belongs to"
    USER ||--o{ EXPENSE : "pays / creates"
    USER ||--o{ EXPENSE_SPLIT : "owes on"
    USER ||--o{ SETTLEMENT : "sends / receives"
    USER ||--o{ AUDIT_LOG : "triggers"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ DISPUTE : "raises / resolves"
    
    GROUP ||--o{ GROUP_MEMBER : "contains"
    GROUP ||--o{ EXPENSE : "logs"
    GROUP ||--o{ SETTLEMENT : "settles"
    GROUP ||--o{ STATEMENT : "audits"
    GROUP ||--o{ CHAT_ROOM : "possesses"
    GROUP ||--o{ AUDIT_LOG : "records"
    GROUP ||--o{ GROUP_INVITATION : "sends"
    
    EXPENSE ||--o{ EXPENSE_SPLIT : "divided by"
    EXPENSE ||--o{ EXPENSE_ATTACHMENT : "includes"
    EXPENSE ||--o{ RECEIPT : "scans"
    EXPENSE ||--o| DISPUTE : "disputed by"
    
    STATEMENT ||--o{ STATEMENT_APPROVAL : "reviewed by"
    SETTLEMENT ||--o{ SETTLEMENT_APPROVAL : "voted by"
    
    IMPORT_JOB ||--o{ IMPORT_ROW : "processes"
    IMPORT_ROW ||--o{ ANOMALY : "flags"
    
    CHAT_ROOM ||--o{ CHAT_MESSAGE : "transmits"
    CHAT_MESSAGE ||--o{ MESSAGE_READ : "read by"
    CHAT_MESSAGE ||--o{ CHAT_MESSAGE : "replies to"

    USER {
        string id PK
        string email UNIQUE
        string name
        string password_hash
        boolean is_verified
        datetime created_at
    }

    GROUP {
        string id PK
        string name
        string default_currency
        string created_by FK
        datetime created_at
    }

    GROUP_MEMBER {
        string id PK
        string group_id FK
        string user_id FK
        enum role "OWNER, ADMIN, MEMBER, VIEWER"
        datetime joined_at
        datetime left_at
    }

    EXPENSE {
        string id PK
        string group_id FK
        string paid_by FK
        string title
        decimal amount
        enum split_type "EQUAL, EXACT, PERCENTAGE, SHARES"
        enum status "DRAFT, ACTIVE, DISPUTED, SETTLED"
        datetime date
    }

    EXPENSE_SPLIT {
        string id PK
        string expense_id FK
        string user_id FK
        decimal amount
        boolean is_paid
    }

    SETTLEMENT {
        string id PK
        string group_id FK
        string payer_id FK
        string payee_id FK
        decimal amount
        enum status "PENDING, PARTIALLY_APPROVED, FULLY_APPROVED, COMMITTED"
        datetime settled_at
    }

    AUDIT_LOG {
        string id PK
        string group_id FK
        string user_id FK
        enum action
        string entity_type
        string entity_id
        json old_value
        json new_value
        datetime created_at
    }
```

---

## 👤 4. User Experience (UX) Flow Diagrams

These state diagrams represent the primary user workflows implemented on the frontend.

### 🔐 A. User Onboarding & Email Verification
```mermaid
stateDiagram-v2
    [*] --> RegisterPage : Fill credentials
    RegisterPage --> RegisterSubmit : Click Signup
    RegisterSubmit --> EmailSent : Generate token & send email mock
    EmailSent --> OTP_Verification : Prompt code in UI
    OTP_Verification --> VerifySubmit : Input token & Submit
    VerifySubmit --> LoginSuccess : Mark isVerified = true
    LoginSuccess --> Dashboard : Redirect to App
```

### 💵 B. Creating & Splitting an Expense
```mermaid
stateDiagram-v2
    [*] --> GroupDashboard : Click "Add Expense"
    GroupDashboard --> ExpenseForm : Fill Title, Amount, Date
    ExpenseForm --> SplitSelector : Select Split Type
    state SplitSelector {
        [*] --> EqualSplit : Divide evenly (default)
        [*] --> ExactSplit : Supply specific amounts
        [*] --> PercentageSplit : Percentages must sum to 100%
        [*] --> ShareSplit : Input weights
    }
    EqualSplit --> SaveExpense
    ExactSplit --> SaveExpense
    PercentageSplit --> SaveExpense
    ShareSplit --> SaveExpense
    SaveExpense --> DB_Write : Validation Success
    DB_Write --> Websocket_Broadcast : Emit Expense Created event
    Websocket_Broadcast --> UpdateBalances : Recalculate Live Balances in Group
    UpdateBalances --> [*]
```

### 📥 C. In-Memory CSV Import Wizard
```mermaid
stateDiagram-v2
    [*] --> ImportTab : Click "Upload Statement"
    ImportTab --> FileSelect : Select CSV File
    FileSelect --> ParseBuffer : Read buffer into memory
    ParseBuffer --> AnomalyScan : Run 12 Anomaly Checks
    AnomalyScan --> WizardPreview : Show rows with status badges
    state WizardPreview {
        [*] --> EditErrorRow : Row has Red Badge (Edit row in table)
        [*] --> SkipRow : Row is duplicate (Toggle off import)
        [*] --> ValidateSuccess : Row is Valid or Warning acknowledged
    }
    EditErrorRow --> WizardPreview
    SkipRow --> WizardPreview
    ValidateSuccess --> RunSimulation : Click "Preview Balance Changes"
    RunSimulation --> BalanceImpactList : View net balance impacts
    BalanceImpactList --> CommitImport : Click "Confirm & Import"
    CommitImport --> ExpenseDB : Write cleaned rows to ledger
    ExpenseDB --> AuditLogged : Append CSV_IMPORTED to Audit Log
    AuditLogged --> [*]
```

### 🤝 D. Settlement & Approval Cycle
```mermaid
stateDiagram-v2
    [*] --> SettlementsTab : View optimized debts
    SettlementsTab --> RecordPayment : Payer clicks "Record Payment"
    RecordPayment --> Status_Pending : Status = PENDING
    Status_Pending --> GroupVoting : Members check checkbox (Approve/Reject)
    state GroupVoting {
        [*] --> VoteApprove : Vote "APPROVE"
        [*] --> VoteReject : Vote "REJECT"
    }
    VoteReject --> Status_Pending : Reset status, notify payer
    VoteApprove --> Status_FullyApproved : All group members voted yes
    Status_FullyApproved --> AdminCommit : Admin clicks "Confirm & Commit"
    AdminCommit --> Status_Committed : Status = COMMITTED (settledAt logged)
    Status_Committed --> BalanceClear : splits marked isPaid = true
    BalanceClear --> [*]
```

---

## 🛠️ 5. Local Development Setup

### 📋 Prerequisites
*   Node.js (v18+)
*   npm or yarn
*   PostgreSQL database (local or Neon DB cloud instance)

### 📥 1. Clone & Configure Workspace
Create the environment configuration files:

#### Backend Configuration: `backend/.env`
Create a `.env` file inside the [backend](file:///e:/splitwise/backend) folder matching [backend/.env.example](file:///e:/splitwise/backend/.env.example):
```env
PORT=5000
DATABASE_URL="postgresql://<username>:<password>@<host>:<port>/<dbname>?sslmode=require"
JWT_ACCESS_SECRET="your_jwt_access_secret_key"
JWT_REFRESH_SECRET="your_jwt_refresh_secret_key"
JWT_ACCESS_EXPIRY="15m"
JWT_REFRESH_EXPIRY="7d"
SMTP_HOST="smtp.mailtrap.io"
SMTP_PORT=2525
SMTP_USER="mock_user"
SMTP_PASS="mock_password"
SMTP_FROM="noreply@splitwisepro.com"
```

#### Frontend Configuration: `frontend/.env`
Create a `.env` file inside the [frontend](file:///e:/splitwise/frontend) folder:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### 📦 2. Install Dependencies
Run the install command in both directories:
```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 🗃️ 3. Database Migration & Seeding
Push the schema definitions and seed data to your PostgreSQL instance. Make sure the backend server is NOT running during pushes to avoid file lock errors on Windows:
```bash
cd backend
npx prisma db push
node prisma/seed.js
```

### 🚀 4. Run Development Servers
Launch both dev tasks:
```bash
# In backend directory
npm run dev

# In frontend directory
npm run dev
```

*   **Frontend Client:** `http://localhost:3000`
*   **Backend Server:** `http://localhost:5000`
*   **Real-time Socket Gateway:** `ws://localhost:5000`

---

## 📜 6. Developer Guidelines
Please refer to the following companion documents for specific architectural and operational details:
*   **[SCOPE.md](file:///e:/splitwise/SCOPE.md)**: Anomaly validation checks and Prisma DB schema definition.
*   **[DECISIONS.md](file:///e:/splitwise/DECISIONS.md)**: Justifications for architectural design patterns and algorithms.
*   **[AI_USAGE.md](file:///e:/splitwise/AI_USAGE.md)**: Prompts, workflow integrations, and resolution of developer bugs.
