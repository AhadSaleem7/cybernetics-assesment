# History 03 — Full-Stack Features & Interview Preparation

## Implemented Features Summary
1. **Email + OTP Auth & RBAC**:
   - AWS Cognito registration verification + custom auth OTP login (`backend/src/services/authService.js`, `backend/src/cognito/*`).
   - JWT verification (`authMiddleware.js`) and role checks (`rbacMiddleware.js`) + Next.js `middleware.ts` blocking non-admins from `/admin`.
2. **Inventory & Task CRUD (1,000+ Records)**:
   - Single-table DynamoDB queries (`PK`/`SK` + `GSI1`) with cursor loops, search, status/category filters, pagination (`seed.js` generates 1,200 SKUs).
3. **Private S3 File Uploads (Multer)**:
   - `uploadMiddleware.js` validates PDF/JPG/PNG and <= 5 MB in memory, stores S3 key in DynamoDB, and serves files exclusively via timed S3 pre-signed URLs.
4. **Real-Time Updates & Low-Stock Alerts**:
   - `realtimeBus.js` + `/api/v1/events/stream` SSE endpoint broadcasts `INVENTORY_UPDATED`, `LOW_STOCK_ALERT`, `TASK_UPDATED`, and `PAYMENT_UPDATED` live without refresh.
5. **Razorpay Test Checkout & Refunds**:
   - Order creation, HMAC-SHA256 signature verification, failure simulation, and admin-only refunds (`paymentService.js`).
6. **Admin Dashboard Charts & Audit Log**:
   - 7-day daily activity bar chart, status-wise distribution bars, and immutable DynamoDB audit log (`auditDao.js`).
7. **Mobile Offline Mode & Auto-Sync**:
   - `AsyncStorage` caching + offline mutation queue (`offlineQueue.ts`) + `NetInfo` auto-sync (`useOfflineSync.tsx`) with idempotent `offlineClientId` deduplication on `/api/v1/tasks/sync`.

## Likely Interview Questions & Concise Answers
- **How do you prevent duplicate writes when mobile offline sync retries?**
  - Each offline mutation carries a client-generated `offlineClientId`. The backend checks for an existing record with that `offlineClientId` before inserting, making `/tasks/sync` idempotent.
- **Why is S3 private and how do users view uploaded PDFs/images?**
  - Public access is blocked at the bucket level (`PublicAccessBlockConfiguration`). After validating the user's JWT, the backend generates a short-lived (300s) IAM-signed S3 pre-signed GET URL.
- **How do you stop XSS and SQL/NoSQL injection in Express?**
  - Helmet security headers, strict Zod schema parsing on all body/query payloads, and `securityValidator.js` rejecting `<script>`, event handlers, `UNION SELECT`, and SQL comment payloads with HTTP 400.
- **Why did you wrap Express with `serverless-http` on Lambda?**
  - It satisfies the zero-EC2 serverless requirement while enabling standard Express middlewares (`multer`, `express-rate-limit`, `helmet`) and local development parity.
