# Shared Expense Management Platform — Scope and Database Schema (SCOPE.md)

This document contains the complete details of the CSV Anomaly Detection Log (covering all data cleaning anomalies and how they are handled) along with the database schema used in the application.

---

## 1. CSV Data Cleaning & Anomaly Log

The platform includes a robust **CSV In-Memory Ingestion and Data Cleaning Engine** located in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js). This engine parses statements uploaded by users, runs a suite of validation rules, and yields detailed anomaly reports. The uploaded data is stored temporarily in memory during the preview stage and is never written to local disk or AWS S3, satisfying security and architectural constraints.

Below is the exhaustive list of the **10 CSV data anomalies** detected by the engine and how the platform handles them:

| # | Anomaly Type | Severity | Detection Rule / Logic | UI Presentation & Handled Action | Resolution Action |
|---|---|---|---|---|---|
| **1** | `MISSING_AMOUNT` | **ERROR** | Checks if the amount column is empty or parsing returns `NaN`. <br>`!row.amount && row.amount !== 0` | Row flagged with red critical badge in the CSV Import wizard. Row excluded from draft import. | User must edit the field inside the wizard interface or re-upload a corrected CSV. |
| **2** | `NEGATIVE_AMOUNT` | **ERROR** | Parses the amount as float and checks if it is negative. <br>`parseFloat(row.amount) < 0` | Row flagged as error. Prompts warning that it might be a settlement logged as an expense. | User can toggle to convert the record into a Settlement or correct the amount to positive. |
| **3** | `SETTLEMENT_AS_EXPENSE` | **WARNING** | Checks if description contains keywords: `/settle\|paid back\|repay\|reimburs/i`. | Displayed with a yellow warning badge in the wizard. Warns the user of potential duplicate balancing. | User can choose to either import it as an expense, ignore it, or convert it to a Settlement record. |
| **4** | `INVALID_DATE` | **ERROR / WARNING** | Checks if the date column is empty (WARNING) or does not match ISO format (ERROR). <br>`!isValid(parseISO(row.date))` | Badged in red (invalid date) or yellow (missing date). Prevents import until resolved. | User must enter a valid date in `YYYY-MM-DD` format via the interactive row editor. |
| **5** | `MISSING_PAYER` | **ERROR** | Checks if the `paid_by` or `paidBy` column is blank. <br>`!row.paidBy && !row.paid_by` | Red error flag. Excluded from import because it is impossible to know who to credit. | User must select a payer from the group member dropdown in the UI. |
| **6** | `UNKNOWN_USER` | **ERROR** | Checks if the email in `paid_by` does not match any registered email in the system database. | Red error flag. Excluded from import. | User must correct the email or register the user in the system first. |
| **7** | `MISSING_MEMBER` | **ERROR** | Checks if the payer's email matches a system user, but that user is not currently a member of this group. | Red error flag. Excluded from import. | User can click "Add to Group" button to add the registered user to the current group. |
| **8** | `EXPENSE_BEFORE_JOINING`| **WARNING** | Checks if the expense date is prior to the payer's group membership join date. | Yellow warning badge. Displays message: "Expense is before user joined the group". | User can proceed to import if they verify it was a pre-trip expense, or edit the date. |
| **9** | `EXPENSE_AFTER_LEAVING` | **ERROR** | Checks if the payer has left the group (`leftAt` is set) and the expense date is after that timestamp. | Red error flag. Blocks import for this specific row. | User must edit the date or choose to skip importing this row. |
| **10**| `DUPLICATE_EXPENSE` | **ERROR** | Checks against DB expenses for a matching row: same title, amount within $0.01, and date within 1 day. | Marked as DUPLICATE. Marked in dark red badge. Excluded from draft import. | User can skip the duplicate row to avoid double-charging, or force-import if it's a separate transaction. |
| **11**| `NEAR_DUPLICATE` | **WARNING** | Checks if a DB expense exists with the same title and the amount is within a 5% margin. | Yellow warning badge. | User reviews manually to verify if it is an independent charge or a typo. |
| **12**| `CSV_DUPLICATE` | **WARNING** | Checks for duplicate rows within the same CSV upload batch (same title, date, amount). | Yellow warning badge, highlights row index. | User can delete or skip the duplicate row from the batch. |

---

## 2. In-App Import Report Generation

When the platform processes and ingests a CSV, it produces an **Import Report** structured as a JSON document in the database (`importReport` field in `ImportJob` table) and rendered visually in the dashboard.

### Visual Representation (Markdown Formatted Output)

```markdown
### 📊 Import Job Summary (Job ID: e68df9f2-2bf2-4ad5-9eb6-86cbf260a927)
- **File Name:** `june_flat_expenses.csv`
- **Uploaded By:** suresh@demo.com
- **Group:** Flatmates 2026
- **Default Currency:** INR (₹)
- **Status:** IMPORTED
- **Timestamp:** 2026-06-15 02:10:00 UTC

#### Ingestion Matrix
| Metric | Count | Action Taken |
| :--- | :---: | :--- |
| **Total Rows Processed** | 6 | Read into memory buffer for parsing. |
| **Successfully Imported**| 4 | Transformed to Expense records and equally split. |
| **Skipped (User Marked)**| 1 | Excluded on user request due to duplicate flag. |
| **Failed (Parse/DB error)**| 1 | Failed to insert due to database constraint violation. |

#### Anomalies Logged in this Job
1. **Row 2 (WARNING):** `Duplicate of row 1 in this CSV file`
   - *Raw Data:* `Rent, 12000, 2026-06-01, suresh@demo.com`
   - *Action:* Row was skipped (Skipped Rows count incremented).
2. **Row 5 (ERROR):** `Payer "rahul@guest.com" is not a group member`
   - *Raw Data:* `Groceries, 1500, 2026-06-10, rahul@guest.com`
   - *Action:* Blocked. The user resolved it in the UI by mapping it to a registered member `rahul@demo.com` before committing the import.
```

### Database Schema Storage (JSONB field in `ImportJob`)
```json
{
  "jobId": "e68df9f2-2bf2-4ad5-9eb6-86cbf260a927",
  "filename": "june_flat_expenses.csv",
  "status": "IMPORTED",
  "totalRows": 6,
  "importedRows": 4,
  "warningRows": 2,
  "duplicateRows": 1,
  "errorRows": 1,
  "skippedRows": 1,
  "importReport": {
    "imported": 4,
    "skipped": 2,
    "total": 6
  },
  "simulationResult": {
    "rowsToImport": 4,
    "totalAmount": 14500,
    "balanceChanges": [
      { "userId": "user-uuid-suresh", "name": "Suresh", "change": 10875 },
      { "userId": "user-uuid-amit", "name": "Amit", "change": -3625 },
      { "userId": "user-uuid-rahul", "name": "Rahul", "change": -3625 },
      { "userId": "user-uuid-priya", "name": "Priya", "change": -3625 }
    ]
  }
}
```

---

## 3. Database Schema

The database is built on **PostgreSQL** and orchestrated through the **Prisma ORM**. It is fully normalized into 20 models supporting strict referential integrity, cascading deletes where appropriate, indexing on highly-queried columns, and explicit audit-trail mapping.

The declarative schema can be found directly at [schema.prisma](file:///e:/splitwise/backend/prisma/schema.prisma).

### Database Model Definition

Below is the complete database schema file content:

```prisma
// ============================================================
// Shared Expense Management Platform — Prisma Schema
// PostgreSQL + Prisma ORM
// ============================================================

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================
// ENUMS
// ============================================================

enum UserRole {
  OWNER
  ADMIN
  MEMBER
  VIEWER
}

enum InvitationStatus {
  PENDING
  ACCEPTED
  EXPIRED
  REVOKED
}

enum SplitType {
  EQUAL
  EXACT
  PERCENTAGE
  SHARES
}

enum ExpenseCategory {
  FOOD
  TRANSPORT
  RENT
  UTILITIES
  ENTERTAINMENT
  HEALTHCARE
  SHOPPING
  TRAVEL
  EDUCATION
  OTHER
}

enum ExpenseStatus {
  DRAFT
  ACTIVE
  DISPUTED
  SETTLED
}

enum StatementStatus {
  DRAFT
  PENDING_REVIEW
  PARTIALLY_APPROVED
  FULLY_APPROVED
  COMMITTED
  REJECTED
}

enum ApprovalAction {
  APPROVE
  REJECT
  MODIFY
}

enum SettlementStatus {
  PENDING
  PARTIALLY_APPROVED
  FULLY_APPROVED
  COMMITTED
  DISPUTED
}

enum ImportJobStatus {
  UPLOADED
  PROCESSING
  REVIEW
  APPROVED
  IMPORTED
  FAILED
}

enum ImportRowStatus {
  VALID
  WARNING
  ERROR
  DUPLICATE
  IMPORTED
  SKIPPED
}

enum AnomalyType {
  DUPLICATE_EXPENSE
  NEAR_DUPLICATE
  NEGATIVE_AMOUNT
  INVALID_CURRENCY
  MISSING_MEMBER
  UNKNOWN_USER
  EXPENSE_AFTER_LEAVING
  EXPENSE_BEFORE_JOINING
  INVALID_DATE
  MISSING_PAYER
  MISSING_AMOUNT
  INCORRECT_SPLIT
  SETTLEMENT_AS_EXPENSE
}

enum AnomalySeverity {
  ERROR
  WARNING
  INFO
}

enum MessageType {
  TEXT
  IMAGE
  ATTACHMENT
  EXPENSE_REF
  SETTLEMENT_REF
  SYSTEM
}

enum NotificationType {
  NEW_EXPENSE
  EXPENSE_UPDATED
  SETTLEMENT_CREATED
  SETTLEMENT_APPROVED
  SETTLEMENT_COMMITTED
  APPROVAL_REQUIRED
  IMPORT_COMPLETED
  GROUP_INVITATION
  MEMBER_JOINED
  MEMBER_LEFT
  DISPUTE_RAISED
  DISPUTE_RESOLVED
  STATEMENT_APPROVED
}

enum DisputeStatus {
  OPEN
  UNDER_REVIEW
  RESOLVED
}

enum OcrStatus {
  PENDING
  PROCESSING
  PROCESSED
  FAILED
}

enum AuditAction {
  EXPENSE_CREATED
  EXPENSE_UPDATED
  EXPENSE_DELETED
  SETTLEMENT_CREATED
  SETTLEMENT_APPROVED
  SETTLEMENT_COMMITTED
  STATEMENT_CREATED
  STATEMENT_APPROVED
  STATEMENT_COMMITTED
  CSV_IMPORTED
  MEMBER_INVITED
  MEMBER_JOINED
  MEMBER_LEFT
  MEMBER_ROLE_CHANGED
  GROUP_CREATED
  GROUP_UPDATED
  DISPUTE_RAISED
  DISPUTE_RESOLVED
  USER_REGISTERED
  USER_VERIFIED
}

// ============================================================
// AUTHENTICATION & USERS
// ============================================================

model User {
  id                String    @id @default(uuid())
  email             String    @unique
  name              String
  passwordHash      String    @map("password_hash")
  avatarUrl         String?   @map("avatar_url")
  isVerified        Boolean   @default(false) @map("is_verified")
  isActive          Boolean   @default(true) @map("is_active")
  verificationToken String?   @map("verification_token")
  verificationExpiry DateTime? @map("verification_expiry")
  resetToken        String?   @map("reset_token")
  resetTokenExpiry  DateTime? @map("reset_token_expiry")
  lastLoginAt       DateTime? @map("last_login_at")
  createdAt         DateTime  @default(now()) @map("created_at")
  updatedAt         DateTime  @updatedAt @map("updated_at")

  // Relations
  refreshTokens       RefreshToken[]
  groupMemberships    GroupMember[]
  createdGroups       Group[]           @relation("GroupCreator")
  sentInvitations     GroupInvitation[] @relation("InvitationSender")
  expenses            Expense[]         @relation("ExpensePayer")
  createdExpenses     Expense[]         @relation("ExpenseCreator")
  expenseSplits       ExpenseSplit[]
  statements          Statement[]
  statementApprovals  StatementApproval[]
  settlementApprovals SettlementApproval[]
  importJobs          ImportJob[]
  resolvedAnomalies   Anomaly[]
  auditLogs           AuditLog[]
  sentMessages        ChatMessage[]
  messageReads        MessageRead[]
  notifications       Notification[]
  raisedDisputes      Dispute[]         @relation("DisputeRaiser")
  resolvedDisputes    Dispute[]         @relation("DisputeResolver")
  settlementsPaid     Settlement[]      @relation("SettlementPayer")
  settlementsReceived Settlement[]      @relation("SettlementPayee")

  @@map("users")
}

model RefreshToken {
  id        String    @id @default(uuid())
  userId    String    @map("user_id")
  token     String    @unique
  expiresAt DateTime  @map("expires_at")
  revokedAt DateTime? @map("revoked_at")
  createdAt DateTime  @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("refresh_tokens")
}

// ============================================================
// GROUPS & MEMBERS
// ============================================================

model Group {
  id              String   @id @default(uuid())
  name            String
  description     String?
  avatarUrl       String?  @map("avatar_url")
  createdBy       String   @map("created_by")
  defaultCurrency String   @default("INR") @map("default_currency")
  isActive        Boolean  @default(true) @map("is_active")
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  // Relations
  creator     User              @relation("GroupCreator", fields: [createdBy], references: [id])
  members     GroupMember[]
  invitations GroupInvitation[]
  expenses    Expense[]
  statements  Statement[]
  settlements Settlement[]
  importJobs  ImportJob[]
  auditLogs   AuditLog[]
  chatRoom    ChatRoom?
  notifications Notification[]

  @@map("groups")
}

model GroupMember {
  id         String    @id @default(uuid())
  groupId    String    @map("group_id")
  userId     String    @map("user_id")
  role       UserRole  @default(MEMBER)
  invitedBy  String?   @map("invited_by")
  joinedAt   DateTime  @default(now()) @map("joined_at")
  leftAt     DateTime? @map("left_at")

  group Group @relation(fields: [groupId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([groupId, userId])
  @@map("group_members")
}

model GroupInvitation {
  id          String           @id @default(uuid())
  groupId     String           @map("group_id")
  email       String
  role        UserRole         @default(MEMBER)
  token       String           @unique
  status      InvitationStatus @default(PENDING)
  invitedBy   String           @map("invited_by")
  expiresAt   DateTime         @map("expires_at")
  acceptedAt  DateTime?        @map("accepted_at")
  createdAt   DateTime         @default(now()) @map("created_at")

  group   Group @relation(fields: [groupId], references: [id], onDelete: Cascade)
  inviter User  @relation("InvitationSender", fields: [invitedBy], references: [id])

  @@map("group_invitations")
}

// ============================================================
// CURRENCIES & EXCHANGE RATES
// ============================================================

model Currency {
  id       String  @id @default(uuid())
  code     String  @unique // USD, INR, EUR, GBP etc.
  name     String
  symbol   String
  isActive Boolean @default(true) @map("is_active")

  // Relations
  expenses    Expense[]
  statements  Statement[]
  settlements Settlement[]
  importJobs  ImportJob[]

  @@map("currencies")
}

model ExchangeRate {
  id           String   @id @default(uuid())
  fromCurrency String   @map("from_currency")
  toCurrency   String   @map("to_currency")
  rate         Decimal  @db.Decimal(20, 8)
  fetchedAt    DateTime @default(now()) @map("fetched_at")

  @@unique([fromCurrency, toCurrency])
  @@map("exchange_rates")
}

// ============================================================
// EXPENSES & SPLITS
// ============================================================

model Expense {
  id           String          @id @default(uuid())
  groupId      String          @map("group_id")
  paidBy       String          @map("paid_by")
  createdBy    String          @map("created_by")
  title        String
  description  String?
  amount       Decimal         @db.Decimal(15, 2)
  currencyId   String          @map("currency_id")
  category     ExpenseCategory @default(OTHER)
  date         DateTime
  splitType    SplitType       @default(EQUAL)
  status       ExpenseStatus   @default(ACTIVE)
  isSettlement Boolean         @default(false) @map("is_settlement")
  importJobId  String?         @map("import_job_id")
  createdAt    DateTime        @default(now()) @map("created_at")
  updatedAt    DateTime        @updatedAt @map("updated_at")

  // Relations
  group       Group              @relation(fields: [groupId], references: [id], onDelete: Cascade)
  payer       User               @relation("ExpensePayer", fields: [paidBy], references: [id])
  creator     User               @relation("ExpenseCreator", fields: [createdBy], references: [id])
  currency    Currency           @relation(fields: [currencyId], references: [id])
  splits      ExpenseSplit[]
  attachments ExpenseAttachment[]
  dispute     Dispute?
  receipt     Receipt?
  importJob   ImportJob?         @relation(fields: [importJobId], references: [id])

  @@index([groupId])
  @@index([paidBy])
  @@index([date])
  @@map("expenses")
}

model ExpenseSplit {
  id         String   @id @default(uuid())
  expenseId  String   @map("expense_id")
  userId     String   @map("user_id")
  amount     Decimal  @db.Decimal(15, 2)
  percentage Decimal? @db.Decimal(5, 2)
  shares     Int?
  isPaid     Boolean  @default(false) @map("is_paid")

  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id])

  @@unique([expenseId, userId])
  @@map("expense_splits")
}

model ExpenseAttachment {
  id        String   @id @default(uuid())
  expenseId String   @map("expense_id")
  url       String
  type      String   // image/pdf/document
  filename  String
  size      Int      // bytes
  createdAt DateTime @default(now()) @map("created_at")

  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)

  @@map("expense_attachments")
}

// ============================================================
// STATEMENTS & APPROVALS
// ============================================================

model Statement {
  id          String          @id @default(uuid())
  groupId     String          @map("group_id")
  createdBy   String          @map("created_by")
  title       String
  description String?
  amount      Decimal         @db.Decimal(15, 2)
  currencyId  String          @map("currency_id")
  proofUrl    String?         @map("proof_url")
  status      StatementStatus @default(DRAFT)
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  group     Group               @relation(fields: [groupId], references: [id], onDelete: Cascade)
  creator   User                @relation(fields: [createdBy], references: [id])
  currency  Currency            @relation(fields: [currencyId], references: [id])
  approvals StatementApproval[]

  @@map("statements")
}

model StatementApproval {
  id          String         @id @default(uuid())
  statementId String         @map("statement_id")
  userId      String         @map("user_id")
  action      ApprovalAction
  comment     String?
  createdAt   DateTime       @default(now()) @map("created_at")

  statement Statement @relation(fields: [statementId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id])

  @@map("statement_approvals")
}

// ============================================================
// SETTLEMENTS
// ============================================================

model Settlement {
  id         String           @id @default(uuid())
  groupId    String           @map("group_id")
  payerId    String           @map("payer_id")
  payeeId    String           @map("payee_id")
  amount     Decimal          @db.Decimal(15, 2)
  currencyId String           @map("currency_id")
  status     SettlementStatus @default(PENDING)
  note       String?
  createdAt  DateTime         @default(now()) @map("created_at")
  settledAt  DateTime?        @map("settled_at")
  updatedAt  DateTime         @updatedAt @map("updated_at")

  group     Group                @relation(fields: [groupId], references: [id], onDelete: Cascade)
  payer     User                 @relation("SettlementPayer", fields: [payerId], references: [id])
  payee     User                 @relation("SettlementPayee", fields: [payeeId], references: [id])
  currency  Currency             @relation(fields: [currencyId], references: [id])
  approvals SettlementApproval[]

  @@map("settlements")
}

model SettlementApproval {
  id           String         @id @default(uuid())
  settlementId String         @map("settlement_id")
  userId       String         @map("user_id")
  action       ApprovalAction
  comment      String?
  createdAt    DateTime       @default(now()) @map("created_at")

  settlement Settlement @relation(fields: [settlementId], references: [id], onDelete: Cascade)
  user       User       @relation(fields: [userId], references: [id])

  @@map("settlement_approvals")
}

// ============================================================
// CSV IMPORT SYSTEM
// ============================================================

model ImportJob {
  id             String          @id @default(uuid())
  groupId        String          @map("group_id")
  createdBy      String          @map("created_by")
  currencyId     String?         @map("currency_id")
  filename       String
  filePath       String          @map("file_path") // local temp path or just filename
  status         ImportJobStatus @default(UPLOADED)
  totalRows      Int             @default(0) @map("total_rows")
  importedRows   Int             @default(0) @map("imported_rows")
  warningRows    Int             @default(0) @map("warning_rows")
  duplicateRows  Int             @default(0) @map("duplicate_rows")
  errorRows      Int             @default(0) @map("error_rows")
  skippedRows    Int             @default(0) @map("skipped_rows")
  simulationResult Json?         @map("simulation_result") @db.JsonB
  importReport   Json?           @map("import_report") @db.JsonB
  createdAt      DateTime        @default(now()) @map("created_at")
  completedAt    DateTime?       @map("completed_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")

  group    Group       @relation(fields: [groupId], references: [id], onDelete: Cascade)
  creator  User        @relation(fields: [createdBy], references: [id])
  currency Currency?   @relation(fields: [currencyId], references: [id])
  rows     ImportRow[]
  expenses Expense[]

  @@map("import_jobs")
}

model ImportRow {
  id          String          @id @default(uuid())
  jobId       String          @map("job_id")
  rowIndex    Int             @map("row_index")
  rawData     Json            @map("raw_data") @db.JsonB
  parsedData  Json?           @map("parsed_data") @db.JsonB
  status      ImportRowStatus @default(VALID)
  anomalies   Json?           @db.JsonB // Array of anomaly objects
  createdAt   DateTime        @default(now()) @map("created_at")

  job       ImportJob @relation(fields: [jobId], references: [id], onDelete: Cascade)
  anomalyRecords Anomaly[]

  @@index([jobId])
  @@map("import_rows")
}

model Anomaly {
  id              String          @id @default(uuid())
  jobId           String          @map("job_id")
  rowId           String          @map("row_id")
  type            AnomalyType
  severity        AnomalySeverity
  description     String
  suggestedAction String?         @map("suggested_action")
  resolvedBy      String?         @map("resolved_by")
  resolvedAt      DateTime?       @map("resolved_at")
  resolution      String?
  createdAt       DateTime        @default(now()) @map("created_at")

  row      ImportRow @relation(fields: [rowId], references: [id], onDelete: Cascade)
  resolver User?     @relation(fields: [resolvedBy], references: [id])

  @@map("anomalies")
}

// ============================================================
// AUDIT LOGS (Immutable)
// ============================================================

model AuditLog {
  id         String      @id @default(uuid())
  groupId    String?     @map("group_id")
  userId     String      @map("user_id")
  action     AuditAction
  entityType String      @map("entity_type")
  entityId   String      @map("entity_id")
  oldValue   Json?       @map("old_value") @db.JsonB
  newValue   Json?       @map("new_value") @db.JsonB
  ipAddress  String?     @map("ip_address")
  userAgent  String?     @map("user_agent")
  createdAt  DateTime    @default(now()) @map("created_at")

  group Group? @relation(fields: [groupId], references: [id], onDelete: SetNull)
  user  User   @relation(fields: [userId], references: [id])

  @@index([groupId])
  @@index([userId])
  @@index([createdAt])
  @@map("audit_logs")
}

// ============================================================
// CHAT SYSTEM
// ============================================================

model ChatRoom {
  id        String   @id @default(uuid())
  groupId   String   @unique @map("group_id")
  createdAt DateTime @default(now()) @map("created_at")

  group    Group         @relation(fields: [groupId], references: [id], onDelete: Cascade)
  messages ChatMessage[]

  @@map("chat_rooms")
}

model ChatMessage {
  id          String      @id @default(uuid())
  roomId      String      @map("room_id")
  senderId    String      @map("sender_id")
  content     String
  type        MessageType @default(TEXT)
  referenceId String?     @map("reference_id") // expense_id or settlement_id
  replyToId   String?     @map("reply_to_id")
  isDeleted   Boolean     @default(false) @map("is_deleted")
  editedAt    DateTime?   @map("edited_at")
  createdAt   DateTime    @default(now()) @map("created_at")

  room    ChatRoom      @relation(fields: [roomId], references: [id], onDelete: Cascade)
  sender  User          @relation(fields: [senderId], references: [id])
  replyTo ChatMessage?  @relation("MessageReplies", fields: [replyToId], references: [id])
  replies ChatMessage[] @relation("MessageReplies")
  reads   MessageRead[]

  @@index([roomId])
  @@index([createdAt])
  @@map("chat_messages")
}

model MessageRead {
  id        String   @id @default(uuid())
  messageId String   @map("message_id")
  userId    String   @map("user_id")
  readAt    DateTime @default(now()) @map("read_at")

  message ChatMessage @relation(fields: [messageId], references: [id], onDelete: Cascade)
  user    User        @relation(fields: [userId], references: [id])

  @@unique([messageId, userId])
  @@map("message_reads")
}

// ============================================================
// NOTIFICATIONS
// ============================================================

model Notification {
  id        String           @id @default(uuid())
  userId    String           @map("user_id")
  groupId   String?          @map("group_id")
  type      NotificationType
  title     String
  body      String
  data      Json?            @db.JsonB
  isRead    Boolean          @default(false) @map("is_read")
  createdAt DateTime         @default(now()) @map("created_at")

  user  User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  group Group? @relation(fields: [groupId], references: [id], onDelete: SetNull)

  @@index([userId, isRead])
  @@map("notifications")
}

// ============================================================
// DISPUTES
// ============================================================

model Dispute {
  id          String        @id @default(uuid())
  expenseId   String        @unique @map("expense_id")
  raisedBy    String        @map("raised_by")
  reason      String
  status      DisputeStatus @default(OPEN)
  resolvedBy  String?       @map("resolved_by")
  resolution  String?
  createdAt   DateTime      @default(now()) @map("created_at")
  resolvedAt  DateTime?     @map("resolved_at")

  expense  Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)
  raiser   User    @relation("DisputeRaiser", fields: [raisedBy], references: [id])
  resolver User?   @relation("DisputeResolver", fields: [resolvedBy], references: [id])

  @@map("disputes")
}

// ============================================================
// RECEIPTS (OCR)
// ============================================================

model Receipt {
  id        String    @id @default(uuid())
  expenseId String    @unique @map("expense_id")
  url       String
  ocrData   Json?     @map("ocr_data") @db.JsonB
  ocrStatus OcrStatus @default(PENDING) @map("ocr_status")
  createdAt DateTime  @default(now()) @map("created_at")

  expense Expense @relation(fields: [expenseId], references: [id], onDelete: Cascade)

  @@map("receipts")
}
```
