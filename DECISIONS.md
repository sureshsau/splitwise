# Shared Expense Management Platform — Decision Log (DECISIONS.md)

This log documents the major design, architectural, and algorithmic decisions made during the development of the Shared Expense Management Platform. It outlines the options considered, trade-offs, and final justifications.

---

## Decision 1: Relational Database & ORM Engine
**Context:** The application manages highly relational data: user accounts, group memberships, transactions, splits, attachments, audit logs, messages, notifications, and approval actions.

*   **Option A: MongoDB + Mongoose (NoSQL Document Store)**
    *   *Pros:* Easy to set up, highly flexible schemas, direct JSON storage.
    *   *Cons:* Lacks native ACID transactions across collections, complex aggregation required for balance checking, risk of data inconsistency for financial entries.
*   **Option B: PostgreSQL + Sequelize ORM**
    *   *Pros:* Traditional SQL with migrations, robust relational properties.
    *   *Cons:* Verbose models and queries, manual migration scripting can be error-prone, weaker TypeScript/JavaScript developer experience compared to modern ORMs.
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
*   **Option B: Save Files Temporarily to Local Backend Disk (`/uploads`)**
    *   *Pros:* Simple setup, low memory footprint on server.
    *   *Cons:* Disk clean-up jobs required, disk I/O latency, vulnerability to disk-filling denial-of-service (DoS) attacks, multi-server scaling issues.
*   **Option C: Completely In-Memory Processing (Buffer to Memory) (Selected)**
    *   *Pros:* Maximum speed (zero disk/cloud overhead), maximum security (data vanishes if upload fails or is aborted), zero persistent file overhead, fully scalable.
    *   *Cons:* High memory usage if large files are processed (mitigated by setting a 5MB CSV upload limit, sufficient for thousands of transactions).

### Justification:
We chose **Option C (In-Memory Processing)**. Implemented in [import.service.js](file:///e:/splitwise/backend/src/services/import.service.js). The CSV buffer is loaded into memory, parsed on-the-fly, validated against the database, and formatted into structured JSON preview responses. The draft rows are only saved to the database inside the `ImportRow` and `ImportJob` relational models, avoiding any physical file storage on disk or S3.

---

## Decision 3: Debt Simplification Algorithm
**Context:** In a shared expense group with $N$ members, raw transactions create complex loops (e.g., A owes B $10, B owes C $10, C owes A $10). We need to calculate the minimum number of settlements to resolve all debts.

*   **Option A: Bilateral Settlements (Raw splits)**
    *   *Pros:* Extremely simple to program.
    *   *Cons:* High number of total transactions ($N \times (N-1)$ potential paths). Members have to make multiple small transfers to different people.
*   **Option B: Greedy Debt Simplification (Selected)**
    *   *Pros:* Reduces total transactions to at most $N-1$. Consolidates debts so members make the absolute minimum number of payments. Pairs the largest debtor with the largest creditor iteratively.
    *   *Cons:* Algorithmic complexity is slightly higher; does not always minimize total cash volume transferred (though it does minimize transaction count).

### Justification:
We chose **Option B (Greedy Debt Simplification)**, implemented as `calculateMinimumSettlements` in [settlement.service.js](file:///e:/splitwise/backend/src/services/settlement.service.js#L6-L50). It mirrors the Splitwise "Simplify Debts" feature. It computes net balances for all members, separates them into debtors and creditors, sorts them, and greedily matches the top of each stack. This yields an elegant, premium user experience.

---

## Decision 4: Real-Time Communication Engine
**Context:** WhatsApp-style chat, notifications, and balance balances need to update immediately without refreshing page tabs.

*   **Option A: Long Polling / HTTP Polling**
    *   *Pros:* Simple REST architecture, stateless.
    *   *Cons:* Massive overhead, delays in chat delivery, poor mobile network performance, unnecessary DB loads.
*   **Option B: Server-Sent Events (SSE)**
    *   *Pros:* Native HTTP connection, lower overhead than WebSockets.
    *   *Cons:* One-way communication only (server to client). Client has to make normal REST requests for sending chat messages, meaning no real-time duplex connections.
*   **Option C: WebSockets via Socket.io (Selected)**
    *   *Pros:* Full-duplex real-time communication, low latency, automatic fallback to long polling if WebSockets are blocked, rooms/namespaces support out-of-the-box.
    *   *Cons:* Requires sticky sessions or Redis adapter for multi-instance scaling (manageable for our current deployment).

### Justification:
We chose **Option C (WebSockets with Socket.io)**. It is implemented in `backend/src/sockets` and integrated with `backend/src/server.js`. This allows the Chat module to feel like a real-time WhatsApp group, handles typing indicators, live balance changes, and pushes notification popups immediately.

---

## Decision 5: Two-Tier Approval Workflows
**Context:** Financial settlements and heavy bank statement additions require group verification to prevent dispute logs.

*   **Option A: Automatic execution**
    *   *Pros:* Instant updates.
    *   *Cons:* High volume of disputes if users log incorrect amounts or false settlements.
*   **Option B: Single-approval scheme**
    *   *Pros:* Quick.
    *   *Cons:* Collusion or simple errors are unchecked.
*   **Option C: Two-Tier Group Vote Approval (Selected)**
    *   *Pros:* Splitwise settlements are marked as `PENDING` -> members vote `APPROVE`/`REJECT`. If any member rejects, it resets. Large statements (e.g. bank uploads) go through `PENDING_REVIEW` and must be committed by an ADMIN/OWNER after members sign off.
    *   *Cons:* Requires manual coordination.

### Justification:
We chose **Option C (Two-Tier Vote Approval)**. This introduces an audit-proof system. Users vote inside the Settlements and Statements dashboard tab. Every action is registered in [schema.prisma](file:///e:/splitwise/backend/prisma/schema.prisma) under `SettlementApproval` and `StatementApproval`, keeping transaction histories clean and verified.
