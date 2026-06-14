# 💸 SplitWise Pro — Premium Shared Expense & Balance Settlement Platform

Welcome to **SplitWise Pro**, a next-generation shared expense management platform. Built to address real-world financial tracking in shared households and group travel, the system pairs Splitwise splitting paradigms with WhatsApp-style real-time group chat, secure in-memory bank statement CSV ingestion, automated anomaly detection, multi-currency conversion, two-tier approvals, and an immutable audit trail.

This repository is organized as a monorepo containing a **Next.js 14** App Router frontend (React 19, Tailwind CSS) and an **Express.js** backend powered by **PostgreSQL** and the **Prisma ORM**.

---

## 🗺️ 1. Systems Architecture

SplitWise Pro separates stateless API transactions from real-time events, ensuring high scalability and responsive data syncing.

```mermaid
flowchart TD
    subgraph Client_Layer [Client Layer — Next.js 14]
        UI[React 19 Dashboard UI]
        Redux[Redux Toolkit State]
        SocketClient[Socket.io Web Socket Client]
    end

    subgraph API_Realtime [API & Real-Time Gateway]
        Express[Express REST Router]
        SocketServer[Socket.io WebSocket Server]
        Auth[JWT Authentication Middleware]
    end

    subgraph Core_Services [Core Backend Services]
        Auth_Service[Auth Service]
        Expense_Service[Expense & Split Service]
        Settlement_Service[Settlement Engine]
        Import_Service[In-Memory CSV Engine]
        Audit_Service[Audit Trail Recorder]
    end

    subgraph Persistence [Database Layer — Neon DB]
        Prisma[Prisma Client ORM]
        PostgreSQL[(Neon PostgreSQL Database)]
    end

    %% Client flows
    UI --> Redux
    Redux -->|REST HTTP Requests| Express
    UI --> SocketClient
    SocketClient <-->|Full Duplex WebSockets| SocketServer

    %% Gateway to Services
    Express --> Auth
    Auth --> Core_Services
    SocketServer --> Core_Services

    %% Services to DB
    Core_Services --> Prisma
    Prisma --> PostgreSQL
```

### 📥 In-Memory CSV Ingest pipeline
No CSV file ever hits persistent storage. Statements are parsed directly from buffers in memory, scanned for anomalies, and presented for user approval.

```mermaid
flowchart LR
    CSV[CSV Statement File] -->|Upload Multipart Buffer| Express[Express Upload Middleware]
    Express -->|In-Memory Buffer| Parser[csv-parse Engine]
    Parser -->|JSON Records| AnomalyEngine[12-Point Anomaly Engine]
    AnomalyEngine -->|Simulation Preview| UI_Wizard[Interactive Review Grid]
    UI_Wizard -->|Confirm & Approve| Database[(PostgreSQL DB Commit)]
```

---

## ⚡ 2. Core Features & In-Depth Walkthrough

### ⚙️ 1. Multi-Currency Split Calculator
*   **Equal Splits:** Divides the amount equally among active members.
*   **Exact Splits:** Users input specific values for each individual.
*   **Percentage Splits:** Values must sum to exactly 100%.
*   **Share Splits:** Allocates amounts proportionally based on weighted shares (e.g., 2 shares for A, 1 share for B).
*   **Live Currency Conversion:** Supports 9 currencies with conversion rates powered by database configurations (INR, USD, EUR, GBP, JPY, AED, SGD, CAD, AUD).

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

## 🗄️ 3. Database Design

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

## 🚀 6. Cloud Deployment Setup (Vercel & Render)

### 💻 Frontend Deployment (Vercel)
The Next.js 14 frontend is pre-configured for Vercel in [vercel.json](file:///e:/splitwise/frontend/vercel.json).
1. Go to your **Vercel Dashboard** and click **Add New > Project**.
2. Import this git repository.
3. In **Project Settings**, configure:
   * **Root Directory:** Set to `frontend`.
   * **Framework Preset:** Next.js (automatically detected).
4. Add the following **Environment Variable** in Vercel:
   * `NEXT_PUBLIC_API_URL`: The URL of your deployed backend REST API (e.g., `https://splitwise-pro-backend.onrender.com`). Note: do not add trailing slashes or `/api` suffix.
5. Click **Deploy**. Vercel will install dependencies, compile, and deploy the application.

---

## 🔍 7. Live Interview Traceability Guide

Use this section to prepare for the live session with evaluators. It links directly to the codebase where key requirements are solved.

### 1. Where are the split calculations coded?
*   The splits math is evaluated in [expense.service.js](file:///e:/splitwise/backend/src/services/expense.service.js).
*   It handles EQUAL splits by filtering active members, EXACT inputs, PERCENTAGE validating that sum equals 100%, and SHARES weighted proportions.

### 2. How are CSV anomalies detected?
*   Open [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js#L21-L175) to view `detectAnomalies`.
*   You will see the sequential validation blocks checking for negative values, date formatting, duplicate logs, and timeline limits.

### 3. How does the app handle timeline exclusions (Sam's Request)?
*   Check [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js#L99-L119).
*   The system compares `row.date` against `member.joinedAt` and `member.leftAt`. If the date is out of range, they are excluded from the split.

### 4. Where is the transaction simplification (Aisha's Request)?
*   Open [settlement.service.js](file:///e:/splitwise/backend/src/services/settlement.service.js#L6-L50) to find the greedy match loop.
*   You can trace how debtors and creditors are sorted and combined to produce minimum payments.

### 5. How are multi-currency rates handled (Priya's Request)?
*   Refer to the `Currency` and `ExchangeRate` queries in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js#L355-L362) and the conversion helper in [expense.service.js](file:///e:/splitwise/backend/src/services/expense.service.js).
*   Any dollar transaction is normalized to default INR balances using dynamic db lookups.
