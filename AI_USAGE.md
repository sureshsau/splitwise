# 🤖 Shared Expense Management Platform — AI Usage Log (AI_USAGE.md)

This document details the AI tools utilized, key prompts, and three concrete instances where the AI generated incorrect code or configuration, how they were caught, and what was changed to resolve them.

---

## 1. AI Tools Utilized
*   **Antigravity IDE Subagent:** Orchestrated filesystem operations, viewed code files, executed terminal commands (e.g. database migrations and seeds), and checked system states.
*   **Google DeepMind Advanced Coding Models:** Designed the system architecture, generated the PostgreSQL database models, wrote Express controllers and service classes, and built the interactive Next.js 14 frontend components.

---

## 2. Key Prompts and Contexts

### 1. Database Schema Design (Neon PostgreSQL + Prisma)
> *"Design a fully normalized PostgreSQL schema via Prisma ORM for a shared expense app. The system must support user registration/email verification, group membership that changes over time (users joining/leaving), expense splits (EQUAL, EXACT, PERCENTAGE, SHARES), dynamic multi-currency rates, settlement records with approval workflows, real-time message chat, notifications, and immutable audit logs."*

### 2. CSV Anomaly Engine (In-Memory Buffer)
> *"Create an Express service that parses uploaded bank CSV files strictly in memory (do not write to disk or cloud storage). It must detect 12 specific anomalies (missing amount, negative amount, duplicate records, timeline validation relative to when users joined or left the group, etc.) and generate a simulation preview of net balance changes for approval before final database write."*

### 3. Real-Time Chat & Ledger Integration
> *"Build a real-time WhatsApp-style chatroom inside the group dashboard using WebSockets. When a user sends a message referencing a ledger entry (e.g., an expense or settlement), format it as an interactive card in the chat. Update group balances in real-time across active client browsers when payments are recorded."*

---

## 3. Concrete AI Failure Modes & Resolutions

Below are three specific instances where the AI produced incorrect configuration, code, or terminal commands, how they were caught, and what was changed to resolve them.

### Case 1: Windows File Lock (EPERM) during Prisma Client Generation
*   **What Went Wrong:** The AI attempted to execute `npx prisma db push` to sync changes with the PostgreSQL database while the Node.js Express server was actively running. On Windows platforms, the Node.js process locks the compiled binary file `query_engine-windows.dll.node` within `node_modules/@prisma/client`. The migration failed with a permissions crash.
*   **How Caught:** Checked the terminal output log which showed the following stack trace:
    ```
    Prisma CLI Error: EPERM: operation not permitted, unlink 'E:\splitwise\backend\node_modules\@prisma\client\runtime\query_engine-windows.dll.node'
    ```
*   **What was Changed:** Stopped the active backend process task, ran the schema generation command successfully while the binary was free, and restarted the server. Documentation was added to enforce database pushes only when the server is idle.

### Case 2: Missing JWT Secret Key configuration error
*   **What Went Wrong:** During a structural rewrite of the server configurations, the AI generated an environment template file that omitted the definition of `JWT_ACCESS_SECRET`. This caused the token-signing helper in `jsonwebtoken` to raise a fatal error during user registration, crashing the user authentication pipeline.
*   **How Caught:** Investigated backend console logs during client registration tests. The registration API returned a 500 error, and the server output logged:
    ```
    E:\splitwise\backend\src\services\auth.service.js:12:38
    Error: secretOrPrivateKey must have a value
        at Object.sign (E:\splitwise\backend\node_modules\jsonwebtoken\sign.js:101:20)
    ```
*   **What was Changed:** Added the variable back into [backend/.env](file:///e:/splitwise/backend/.env) and modified the configuration loaders to supply a safe development fallback key:
    ```javascript
    const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'fallback_development_secret';
    ```

### Case 3: Next.js Build Failure due to Unescaped Apostrophes in JSX
*   **What Went Wrong:** The AI generated JSX code for the authentication recovery and reset pages containing raw single quotes and apostrophes in text nodes (e.g., `Let's find your account` or `Don't worry`). Strict Next.js compiler settings treat unescaped HTML characters in JSX as compile-time failures.
*   **How Caught:** The frontend compile script (`npm run build`) failed during build pipeline validation:
    ```
    ESLint Error: `react/no-unescaped-entities`
    E:\splitwise\frontend\app\(auth)\forgot-password\page.js
    13:42  Error: HTML entity, `&apos;` should be used.
    ```
*   **What was Changed:** Replaced all raw apostrophes in Next.js JSX pages with the safe `&apos;` code entity (e.g., `Let&apos;s`) or enclosed the text nodes in braces like `{"Don't"}` to ensure that production builds compile without issues.
