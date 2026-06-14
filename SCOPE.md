# 💸 SplitWise Pro — Scope, Anomaly Log, & Database Schema (SCOPE.md)

This document contains the complete details of the CSV Anomaly Detection Log (covering all 12 deliberate CSV data problems, policies, and actions), solutions to the individual flatmate requests, in-app Import Report specifications, and the complete database schema.

---

## 1. The 12 Deliberate CSV Data Anomalies & Handling Policies

The platform includes a robust **CSV In-Memory Ingestion and Data Cleaning Engine** located in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js). Below are the 12 deliberate data anomalies detected in messy spreadsheets, our chosen architectural policies, and how they are resolved:

### 1. `MISSING_AMOUNT`
*   **Severity:** **ERROR**
*   **Detection:** Checks if the amount column is empty or parsing returns `NaN`. (`!row.amount && row.amount !== 0`)
*   **Policy:** A transaction cannot exist without a monetary value. The engine blocks the row from ingestion.
*   **UI & Resolution:** Displays a red badge with an inline editor. The user must manually input the missing amount in the wizard or skip the row.

### 2. `NEGATIVE_AMOUNT`
*   **Severity:** **ERROR**
*   **Detection:** Parses the amount as a float and checks if it is negative. (`parseFloat(row.amount) < 0`)
*   **Policy:** Instead of guessing if a negative amount is a refund or a settlement, the system flags it. We treat it as an error to prevent silent corruption of balances.
*   **UI & Resolution:** Surfaces an error warning. The user can convert the row into a Settlement record (with matching credit/debit directions) or correct the amount to positive if it was a data entry typo.

### 3. `SETTLEMENT_AS_EXPENSE`
*   **Severity:** **WARNING**
*   **Detection:** Checks if the description contains keywords indicating reimbursement: `/settle|paid back|repay|reimburs/i`.
*   **Policy:** Settlements logged as normal expenses artificially double-inflate group spending metrics and disrupt balance calculations. They must be routed through the Settlement engine.
*   **UI & Resolution:** Badged in yellow. The wizard gives the user an action button to "Convert to Settlement", mapping the payer to debtor and payee to creditor, or keep as an expense if it was a false positive.

### 4. `INVALID_DATE`
*   **Severity:** **ERROR** (Format error) / **WARNING** (Missing date)
*   **Detection:** Validates if the date column is blank or fails to parse via `parseISO` in `date-fns`.
*   **Policy:** All transactions must be placed in a chronological timeline. Missing dates default to the current upload date with a warning; unparseable strings are blocked as errors.
*   **UI & Resolution:** Surfaces an inline calendar picker in the wizard table. The user selects a valid `YYYY-MM-DD` date.

### 5. `MISSING_PAYER`
*   **Severity:** **ERROR**
*   **Detection:** Checks if the `paid_by` or `paidBy` column is blank or contains only whitespace.
*   **Policy:** A balance ledger cannot allocate debt without knowing who paid the initial capital. The row is blocked.
*   **UI & Resolution:** Renders a dropdown select box containing all active group members. The user must designate a valid payer.

### 6. `UNKNOWN_USER`
*   **Severity:** **ERROR**
*   **Detection:** Checks if the email in `paid_by` does not exist anywhere in the registered system database.
*   **Policy:** The platform enforces strict referential integrity. No expense can be assigned to an unverified email.
*   **UI & Resolution:** Flags the row in red. Renders an "Invite User" or "Correct Email" action. The import cannot proceed until the email is corrected or the user registers.

### 7. `MISSING_MEMBER`
*   **Severity:** **ERROR**
*   **Detection:** The email is registered in the system but the user is not a member of the group.
*   **Policy:** Group expenses can only be paid by members of that group. Ingestion is blocked.
*   **UI & Resolution:** Renders an inline button: "Add to Group". Clicking this immediately adds the registered user to the group membership list and clears the validation flag.

### 8. `EXPENSE_BEFORE_JOINING`
*   **Severity:** **WARNING**
*   **Detection:** Compares the expense date against the group member's `joinedAt` timestamp.
*   **Policy:** Members must not be charged for expenses logged before they joined the group (e.g. Sam's request).
*   **UI & Resolution:** Surfaces a warning. The engine automatically recalculates the equal split for this specific expense by **excluding** this member, dividing the amount only among the active members on that date.

### 9. `EXPENSE_AFTER_LEAVING`
*   **Severity:** **ERROR**
*   **Detection:** Compares the expense date against the member's `leftAt` timestamp.
*   **Policy:** Members who have officially left the group cannot be charged for future group purchases (e.g. Meera's request).
*   **UI & Resolution:** Excludes the departed member from splits. If they are logged as the payer, it throws a blocking error requiring the user to change the date or change the payer.

### 10. `DUPLICATE_EXPENSE`
*   **Severity:** **ERROR**
*   **Detection:** Scans existing database expenses in the group for an exact match: same title, amount (within 0.01), and date (within 1 day).
*   **Policy:** Silent duplicates must be caught to prevent double-charging.
*   **UI & Resolution:** Flags the row in red. The import wizard automatically marks the row to be **skipped** by default. The user can override this if it is a recurring charge (e.g., monthly rent).

### 11. `NEAR_DUPLICATE`
*   **Severity:** **WARNING**
*   **Detection:** Scans existing expenses with the same title and date, but where the amount differs by less than 5%.
*   **Policy:** Catches data entry typos where the same dinner was logged with slightly different amounts.
*   **UI & Resolution:** Renders a warning box showing the side-by-side comparison of the database entry and the CSV row, asking the user to confirm which row wins.

### 12. `CSV_DUPLICATE`
*   **Severity:** **WARNING**
*   **Detection:** Scans for identical rows (same title, date, amount) within the uploaded CSV file itself.
*   **Policy:** Prevent bulk spreadsheet entry duplicates from corrupting the ledger.
*   **UI & Resolution:** Flags the duplicates with an overlay, highlighting which rows are identical and defaulting the secondary rows to "Skip".

---

## 2. Resolving the Flatmates' Product Requests

The platform directly addresses the user feedback and constraints mentioned in [Updated Assignment_Spreetail.pdf](file:///e:/splitwise/Updated Assignment_Spreetail.pdf):

*   **Aisha ("I just want one number per person. Who pays whom, how much, done."):**
    *   *Implementation:* The system implements a **Greedy Debt Simplification Algorithm** in [settlement.service.js](file:///e:/splitwise/backend/src/services/settlement.service.js#L6-L50). Instead of multiple bilateral payments, it consolidates net positions and pairs the largest debtor with the largest creditor, yielding a clean ledger with at most $N-1$ transaction instructions.
*   **Rohan ("No magic numbers. If the app says I owe ₹2,300, I want to see exactly which expenses make that up."):**
    *   *Implementation:* Renders a **Detailed Balance Explanation Panel** in the UI. For any member's balance, the user can click "Explain Balance" to see an interactive breakdown listing the exact expenses, dates, split calculations, and conversion rates that sum up to their final net balance.
*   **Priya ("Half the trip was in dollars. The sheet pretends a dollar is a rupee. That can't be right."):**
    *   *Implementation:* Built-in **Multi-Currency Conversion Engine**. The `Currency` and `ExchangeRate` tables map live rates (e.g., USD to INR = 83.5). The import engine reads the original currency and automatically standardizes the split calculations, converting dollars to rupees using exchange rates at the time of calculation.
*   **Sam ("I moved in mid-April. Why would March electricity affect my balance?"):**
    *   *Implementation:* Implements **Timeline-based Splits** in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js#L99-L119). Equal splits dynamically check the active group memberships on the expense date. Sam's joined date (April 15) automatically excludes him from any expense logged in March, sparing him from the March electricity splits.
*   **Meera ("Clean up the duplicates — but I want to approve anything the app deletes or changes."):**
    *   *Implementation:* A interactive **CSV Import Wizard**. Uploaded files are first processed in-memory and presented in an interactive table. Any duplicate or near-duplicate is highlighted. The user must manually check/approve changes before committing them to the database.

---

## 3. In-App Import Report Generation

When a CSV is committed, an **Import Report** JSON object is stored in the database (`ImportJob` table) and visualized on the dashboard.

### Example Markdown Report Output
```markdown
### 📊 Ingestion Summary (Job ID: a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d)
- **Source File:** `expenses_export.csv`
- **Imported By:** aisha@demo.com
- **Group:** Goa Trip Group
- **Status:** IMPORTED
- **Timestamp:** 2026-06-15 02:15:00 UTC

#### Processing Matrix
| Category | Rows | Status / Action Taken |
| :--- | :---: | :--- |
| **Total Rows Uploaded** | 12 | Ingested via in-memory buffer. |
| **Successfully Imported**| 8 | Verified, split calculations saved. |
| **Duplicates Skipped**  | 2 | Flagged and excluded on review. |
| **Payer Mapped in UI**  | 1 | Mapped un-registered user to group member. |
| **Corrected Dates**     | 1 | Formatted invalid string to YYYY-MM-DD. |

#### Anomalies Logged & Handled
1. **Row 3 (WARNING):** `Settlement logged as expense` ("repaid Priya ₹500").
   - *Action:* Converted to Settlement record. Skip expense splitting.
2. **Row 7 (ERROR):** `Expense before Sam joined` ("March Electricity").
   - *Action:* Sam excluded from equal split calculations. Split distributed among Aisha, Rohan, and Priya.
3. **Row 11 (ERROR):** `Duplicate entry` ("Bar Dinner, ₹1,200").
   - *Action:* Dropped from database commit list.
```

---

## 4. Complete Database Schema

The declarative schema can be found directly at [schema.prisma](file:///e:/splitwise/backend/prisma/schema.prisma).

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
