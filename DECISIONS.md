# 🧠 Shared Expense Management Platform — Decision Log (DECISIONS.md)

This log documents the major design, architectural, and algorithmic decisions made during the development of the Shared Expense Management Platform. It outlines the options considered, trade-offs, and final justifications.

---

## Decision 1: Relational Database & ORM Engine
**Context:** The application manages highly relational data: user accounts, group memberships, transactions, splits, attachments, audit logs, messages, notifications, and approval actions.

*   **Option A: MongoDB + Mongoose (NoSQL Document Store)**
    *   *Pros:* Easy to set up, highly flexible schemas, direct JSON storage.
    *   *Cons:* Lacks native ACID transactions across collections, complex aggregation required for balance checking, risk of data inconsistency for financial entries.
*   **Option B: PostgreSQL + Sequelize ORM**
    *   *Pros:* Traditional SQL with migrations, robust relational properties.
    *   *Cons:* Verbose models and queries, manual migration scripting can be error-prone, weaker developer experience compared to modern ORMs.
*   **Option C: PostgreSQL + Prisma ORM (Selected)**
    *   *Pros:* Clean declarative schema modeling in [schema.prisma](file:///e:/splitwise/backend/prisma/schema.prisma), automated migration creation, strong developer experience, intuitive API, and robust support for transaction rollbacks (`prisma.$transaction`).
    *   *Cons:* Over-abstraction of SQL queries (minor issue, circumvented via raw SQL when optimizing complex queries).

### Justification:
We chose **Option C (PostgreSQL + Prisma)**. Financial systems require strict transactional guarantees, constraints, and foreign key relations. Prisma's schema modeling makes defining complex relationships (such as self-referencing messages for chat replies, user roles in memberships, and distinct payers vs receivers) extremely clean and type-safe.

---

## Decision 2: In-Memory CSV Processing (Zero Disk/S3 Policy)
**Context:** Statement upload needs to process CSV files, parse rows, run multi-layered validations (anomaly detection), and present a preview/simulation before final DB commit.

*   **Option A: AWS S3 Cloud Storage + Lambda Parser**
    *   *Pros:* Decoupled architecture, scalable, files are persisted for audit recovery.
    *   *Cons:* High setup cost, introduces network latency, security risk of storing uncleaned CSV files, AWS credential dependencies, orphan file accumulation.
*   **Option B: Save Files Temporarily to Local Disk (`/uploads`)**
    *   *Pros:* Simple setup, low memory footprint on server.
    *   *Cons:* Disk clean-up jobs required, disk I/O latency, vulnerability to disk-filling denial-of-service (DoS) attacks, multi-server scaling issues.
*   **Option C: Completely In-Memory Processing (Buffer to Memory) (Selected)**
    *   *Pros:* Maximum speed (zero disk/cloud overhead), maximum security (data vanishes if upload fails or is aborted), zero persistent file overhead, fully scalable.
    *   *Cons:* High memory usage if large files are processed (mitigated by setting a 5MB CSV upload limit, sufficient for thousands of transactions).

### Justification:
We chose **Option C (In-Memory Processing)**. Implemented in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js). The CSV buffer is loaded into memory, parsed on-the-fly, validated against the database, and formatted into structured JSON preview responses. The draft rows are only saved to the database inside the `ImportRow` and `ImportJob` relational models, avoiding any physical file storage on disk or S3.

---

## Decision 3: Debt Simplification Algorithm (Aisha's Request)
**Context:** In a shared expense group with $N$ members, raw transactions create complex loops (e.g., A owes B $10, B owes C $10, C owes A $10). We need to calculate the minimum number of settlements to resolve all debts, satisfying Aisha's request for "one number per person".

*   **Option A: Bilateral Settlements (Raw splits)**
    *   *Pros:* Extremely simple to program.
    *   *Cons:* High number of total transactions ($N \times (N-1)$ potential paths). Members have to make multiple small transfers to different people.
*   **Option B: Greedy Debt Simplification (Selected)**
    *   *Pros:* Reduces total transactions to at most $N-1$. Consolidates debts so members make the absolute minimum number of payments. Pairs the largest debtor with the largest creditor.
    *   *Cons:* Algorithmic complexity is higher; does not always minimize total cash volume transferred (though it does minimize transaction count).

### Justification:
We chose **Option B (Greedy Debt Simplification)**, implemented as `calculateMinimumSettlements` in [settlement.service.js](file:///e:/splitwise/backend/src/services/settlement.service.js#L6-L50). It computes net balances for all members, separates them into debtors and creditors, sorts them, and greedily matches the top of each stack. This yields an elegant, consolidated balance sheet.

---

## Decision 4: Multi-Currency & Exchange Rate Auditability (Priya's USD Request)
**Context:** Priya correctly notes that USD spending cannot be treated as INR. We must convert currencies while preserving historical consistency so Rohan can audit his balance.

*   **Option A: Frontend-Only Currency Conversion (Using client-side state or external API)**
    *   *Pros:* Simplifies backend schema.
    *   *Cons:* Lacks auditability. If exchange rates fluctuate, the historical ledger changes silently, violating Rohan's request for "no magic numbers".
*   **Option B: Database-Stored Exchange Rates with Date Mapping (Selected)**
    *   *Pros:* Storing rates in the database guarantees reproducibility of old calculations. When a transaction is logged, it refers to a specific `Currency` and standardizes balance impacts.
    *   *Cons:* Requires syncing an exchange rate database table (`ExchangeRate`).

### Justification:
We chose **Option B**. The platform tracks multiple currencies natively in the database schema. When an expense is recorded in USD, it calculates the equivalent group default currency (INR) using rates mapped to that transaction period, ensuring total transparency.

---

## Decision 5: Timeline-Based Group Split Validation (Sam's Request)
**Context:** Sam moved in mid-April. He should not be split into electricity expenses dated in March, nor should Meera be charged after she left.

*   **Option A: Static Split Allocations**
    *   *Pros:* Easier database inserts.
    *   *Cons:* Silent billing errors. If a user uploads a March bill, Sam is billed unless manually deselected.
*   **Option B: Group Membership Timeline Validation (Selected)**
    *   *Pros:* The split calculator checks if the expense date falls between a member's `joinedAt` and `leftAt` timestamps. Sam is automatically excluded from March bills, and Meera is excluded from April bills.
    *   *Cons:* Requires checking group membership histories for every transaction save.

### Justification:
We chose **Option B**. Implemented in the transaction creation service and [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js#L99-L119). This provides automated fairness that adapts as group membership changes over time.

---

## Decision 6: Interactive Preview & Approval Wizard (Meera's Request)
**Context:** Meera wants to clean up duplicate entries but insists on approving anything the app deletes or changes.

*   **Option A: Automated Silent Deduplication**
    *   *Pros:* Fast imports.
    *   *Cons:* High risk of deleting legitimate repeat expenses (e.g. daily food) and violates Meera's request for manual sign-off.
*   **Option B: Interactive Import Preview and Toggle Wizard (Selected)**
    *   *Pros:* Ingests the CSV to memory, flags potential duplicates (`DUPLICATE_EXPENSE` and `NEAR_DUPLICATE`), defaults duplicates to "skip", and displays them in a grid. The user reviews, updates, and approves the changes before they hit the ledger database.
    *   *Cons:* Requires building a detailed multi-step frontend state machine wizard.

### Justification:
We chose **Option B**. It provides complete transparency, allowing users to modify or skip rows directly before database write transactions are executed.
