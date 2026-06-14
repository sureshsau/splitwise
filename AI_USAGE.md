# Shared Expense Management Platform — AI Usage & Resolution Log (AI_USAGE.md)

This document details the AI tools utilized, the key prompts used during development, and three concrete instances where the AI generated incorrect code or operations, how these bugs were detected, and how they were resolved.

---

## 1. AI Tools Utilized
*   **Antigravity IDE Subagent:** Used for filesystem searches, directory listing, automated file viewing, and executing scripts.
*   **Google DeepMind Advanced Coding Agent:** Used for architecting, writing logic, generating database schemas, debugging, and pair programming.

---

## 2. Key Prompts and Contexts
Here are the core prompts supplied during development that shaped the application architecture:

1.  **Auth Architecture Prompt:**
    > *"Implement a JWT-based authentication service in the Express backend using access and refresh tokens. Include routes for login, registration, email verification, password reset, and token refreshing. Secure all endpoints using an auth middleware."*
2.  **In-Memory CSV Engine Prompt:**
    > *"Create a CSV upload and anomaly parsing engine. The CSV file must remain in memory (never written to disk or S3). Automatically scan for negative amounts, unknown users, duplicate transactions (within 1 day/same title), and dates before/after group membership. Return a simulation breakdown of the balance impacts before committing."*
3.  **Real-Time & Settlement Prompt:**
    > *"Implement a greedy transaction simplification algorithm (Splitwise-style) to calculate the minimum settlements between members. Integrate Socket.io on the backend and frontend to support real-time chat, balance updates, and approval status push notifications."*

---

## 3. Concrete AI Failure Modes & Resolutions

Below are three specific instances where the AI produced incorrect configuration, code, or terminal commands, how they were caught, and what was changed to resolve them.

### Case 1: Windows File Lock (EPERM) on Prisma Client Binary
*   **What went wrong:** The AI attempted to execute `npx prisma db push` to synchronize changes with the PostgreSQL database while the Node.js Express server was running. In Windows, Prisma locks the generated Client binary node library (`query_engine-windows.dll.node`) during execution. The database push failed with an `EPERM` file-locking error, interrupting compilation.
*   **How caught:** The terminal execution failed with the following log:
    ```
    Prisma CLI Error: EPERM: operation not permitted, unlink 'E:\splitwise\backend\node_modules\@prisma\client\runtime\query_engine-windows.dll.node'
    ```
*   **What was changed:** Stopped the backend dev server process running in the background, executed `npx prisma db push` to generate the new Client, and then booted the Express backend server back up. A note was added in the documentation to always stop active servers before running schema updates.

### Case 2: Missing JWT Secret Key configuration error
*   **What went wrong:** During a structural update to the environment variable configurations, the AI generated a new `.env` file that accidentally excluded `JWT_ACCESS_SECRET`. This caused the token generation library `jsonwebtoken` to throw a fatal error when signing verification and access tokens on the user registration route.
*   **How caught:** Caught during manual registration flow testing. The register API failed with a 500 error, and the server log reported:
    ```
    E:\splitwise\backend\src\services\auth.service.js:12:38
    Error: secretOrPrivateKey must have a value
    ```
*   **What was changed:** We edited the config file to restore the `JWT_ACCESS_SECRET` to [backend/.env](file:///e:/splitwise/backend/.env), and modified the configuration loaders to supply a safe development fallback key (`process.env.JWT_ACCESS_SECRET || 'dev_secret_key'`) to prevent hard crashes during development.

### Case 3: Next.js Build Failure due to Unescaped Apostrophes in JSX
*   **What went wrong:** The AI generated code for the client authentication layouts (e.g. `forgot-password/page.js` and `reset-password/page.js`) containing raw unescaped single quotes/apostrophes in the body text (e.g. `Let's reset your password` or `Don't worry, we got you`). Next.js has strict ESLint configurations that treat unescaped HTML entities as compile-time failures.
*   **How caught:** During validation, we ran `npm run build` inside the frontend directory, resulting in compilation failures:
    ```
    ESLint Error: `react/no-unescaped-entities`
    E:\splitwise\frontend\app\(auth)\forgot-password\page.js
    13:42  Error: HTML entity, `&apos;` or `&apos;` should be used.
    ```
*   **What was changed:** We replaced all raw apostrophes in Next.js JSX pages with `&apos;` (e.g., `Let&apos;s`) or enclosed the entire string in braces like `{"Don't"}` to ensure that the Next.js production build passes flawlessly.
