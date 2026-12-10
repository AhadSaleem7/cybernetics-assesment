# AI Agent Instructions — StockFlow (Real-time Task & Inventory SaaS)

## 1. Project Overview & Concise Requirements
StockFlow is a cloud-native, serverless Real-Time Task & Inventory Management platform built exclusively on **AWS Serverless** (no EC2 permitted) with a **Next.js (App Router)** web dashboard and an **Expo React Native** offline-first mobile app.

### Core Functional & Security Requirements
1. **Authentication (Email + OTP)**: AWS Cognito User Pool with email OTP verification at both registration and login (no fake/mocked bypass in production; real JWT issuance & verification).
2. **Role-Based Access Control (RBAC)**: Roles `ADMIN` (Shop Owner), `STAFF` (Store Staff), and `VIEWER` (Auditor). Non-admins are strictly blocked from `/admin` web routes and admin API endpoints (`403 Forbidden`).
3. **CRUD at Scale**: Full Inventory & Task CRUD supporting **1,000+ records** with cursor/page pagination, keyword search, and multi-field filtering (status, category, assignee).
4. **Private S3 File Uploads**: Upload invoices/receipts/photos using `multer` (memoryStorage) in the API layer, restricted to **PDF, JPG, PNG** and **<= 5 MB**. Store only the S3 object key in DynamoDB; serve files strictly via **S3 pre-signed URLs**.
5. **Real-Time Updates & Low-Stock Alerts**: Live status changes and low-stock threshold alerts visible in the dashboard without manual page refresh (Server-Sent Events / WebSocket + live sync).
6. **Payment Simulation (Razorpay Test)**: Supplier restock / subscription order checkout supporting Razorpay Test success, failure, and refund lifecycles with signature verification.
7. **Notifications**: In-app notification center persisted in DynamoDB plus transactional email dispatch (AWS SES / SMTP fallback).
8. **Immutable Audit Log**: Every create/update/delete/status/payment mutation records `{ actor, role, action, entityType, entityId, before, after, timestamp }` in DynamoDB.
9. **Admin Analytics Dashboard**: Daily activity and status-wise distribution charts (inventory health + task progress + payment summary).
10. **Security Hardening**: Express rate limiting, strict Zod input validation, XSS/SQLi payload rejection (`400 Bad Request`), Helmet headers, and zero hardcoded secrets.
11. **Mobile Offline Mode**: React Native (Expo) shares the same Cognito/JWT login as web, caches fetched items/tasks locally, queues offline mutations, and auto-syncs upon network reconnection.
12. **Postman Collection**: Always maintain `/postman/StockFlow_API.postman_collection.json` covering every API endpoint with example payloads and auth headers.

---

## 2. Tech Stack & Folder Layout
```text
/
├── .agents/                  # AI agent skills, instructions.md, and feature history
├── backend/                  # Express + serverless-http AWS Lambda APIs (Node.js 22)
├── frontend-web/             # Next.js App Router (TypeScript + Tailwind CSS)
├── frontend-mobile/          # React Native (Expo Router + TypeScript + Offline Sync)
├── infra/                    # AWS SAM CloudFormation JSON (sam_template_prod.json)
├── postman/                  # Generated Postman Collection JSON for all APIs
├── tests/                    # Automated backend & security tests (>=70% coverage)
└── README.md                 # Architecture, <10-min setup, AWS cost, 1-more-week plan
```

---

## 3. Backend Architecture (AWS Lambda + DynamoDB Single-Table)
- **Pattern**: Strict `Route -> Middleware (Auth/RBAC/Validation) -> Controller -> Service -> DAO -> DynamoDB/S3`.
- **Single-Table Design (`StockFlowTable`)**:
  - `PK` / `SK` primary key + `GSI1PK` / `GSI1SK` (entity listing, status & date queries).
  - Entity key prefixes:
    - Users: `PK=USER#<userId>`, `SK=PROFILE` (`GSI1PK=EMAIL#<email>`)
    - Inventory: `PK=INV#<itemId>`, `SK=META` (`GSI1PK=ENTITY#INVENTORY`, `GSI1SK=<status>#<updatedAt>`)
    - Tasks: `PK=TASK#<taskId>`, `SK=META` (`GSI1PK=ENTITY#TASK`, `GSI1SK=<status>#<createdAt>`)
    - Payments: `PK=PAY#<paymentId>`, `SK=META` (`GSI1PK=ENTITY#PAYMENT`, `GSI1SK=<status>#<createdAt>`)
    - Notifications: `PK=NOTIF#<userId>`, `SK=<createdAt>#<notifId>`
    - Audit Logs: `PK=AUDIT#<entityType>`, `SK=<createdAt>#<auditId>` (`GSI1PK=ENTITY#AUDIT`, `GSI1SK=<createdAt>`)
- **Structure**:
  - `backend/src/config/` — Env loader, AWS SDK v3 singletons (DynamoDB, S3, Cognito, SES)
  - `backend/src/middlewares/` — `authMiddleware`, `rbacMiddleware`, `rateLimiter`, `securityValidator`, `uploadMiddleware` (Multer)
  - `backend/src/routes/` — Express routers mapping paths to validators + controllers
  - `backend/src/controllers/` — HTTP request parsing and status responses only
  - `backend/src/services/` — Business rules, audit logging, low-stock alert triggers, Razorpay verification
  - `backend/src/dao/` — Single-table DynamoDB read/write operations
  - `backend/src/utils/` — Pure helpers, custom errors, Postman collection generator
  - `backend/src/app.js` & `backend/src/handler.js` — Express app & AWS Lambda `serverless-http` handler

### Backend Sample Code (Controller + DAO)
```js
// Controller example
const inventoryController = {
  createItem: async (req, res, next) => {
    try {
      const item = await inventoryService.createItem(req.validatedBody, req.user);
      return res.status(201).json({ success: true, data: item });
    } catch (err) {
      return next(err);
    }
  },
};

// DAO example (Single-Table DynamoDB)
const inventoryDao = {
  putItem: async (item) => {
    await docClient.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    return item;
  },
};
```

---

## 4. Frontend Web Architecture (Next.js App Router)
Strictly follow these boundaries inside `frontend-web/`:
```text
frontend-web/
├── public/
└── src/
    ├── app/                  # Thin routes, layouts & route handlers ONLY
    │   ├── (auth)/           # login/, register/, verify-otp/
    │   ├── (dashboard)/      # inventory/, tasks/, payments/, notifications/, admin/
    │   ├── api/health/route.ts
    │   ├── layout.tsx
    │   ├── loading.tsx
    │   ├── error.tsx
    │   └── not-found.tsx
    ├── features/             # Domain modules: auth, inventory, tasks, payments, admin
    │   └── <feature>/
    │       ├── components/
    │       ├── actions.ts
    │       ├── queries.ts
    │       ├── schemas.ts
    │       └── types.ts
    ├── components/           # Shared UI primitives (ui/), layout/, providers/
    ├── lib/                  # apiClient.ts, auth.ts, env.ts, utils.ts
    ├── hooks/                # Custom client hooks (useRealtimeEvents.ts, etc.)
    └── types/
```
- **Rules**: Keep `app/**/page.tsx` thin; validate inputs with Zod; push `'use client'` to interactive leaf components; use `@/*` path aliases; block non-`ADMIN` users from `/admin` via route guard & middleware.

---

## 5. Frontend Mobile Architecture (React Native Expo — Industry Standard)
Strictly adhere to this feature-first structure inside `frontend-mobile/`:
```text
frontend-mobile/
├── app/                      # Expo Router screens (thin navigation wrappers)
│   ├── (auth)/               # login.tsx, register.tsx, verify-otp.tsx
│   ├── (tabs)/               # index.tsx (Inventory), tasks.tsx, payments.tsx, alerts.tsx, profile.tsx
│   └── _layout.tsx           # Auth guard + OfflineSyncProvider
├── src/
│   ├── features/             # Self-contained feature modules
│   │   ├── auth/             # AuthService, hooks, OTP forms
│   │   ├── inventory/        # Inventory cards, offline item creation, search/filter
│   │   ├── tasks/            # Task status updates, file attachment upload
│   │   ├── payments/         # Razorpay test checkout/failure/refund simulation
│   │   └── notifications/    # In-app alert feed
│   ├── services/
│   │   ├── api/              # Axios/Fetch client with JWT interceptor
│   │   ├── storage/          # AsyncStorage cache layer
│   │   └── sync/             # Offline mutation queue & NetInfo auto-sync engine
│   ├── components/           # Reusable UI primitives & OfflineBanner
│   ├── hooks/                # useNetworkStatus, useOfflineSync
│   ├── types/                # Shared TypeScript interfaces
│   └── config/               # API URL & constants
├── app.json                  # Expo config & Android package metadata
└── eas.json                  # EAS Build profiles (APK preview & production)
```

---

## 6. Testing, IaC & History Rules
- **Backend Tests (`/tests`)**: Follow TDD / high-coverage Jest + Supertest tests (>=70% mandatory, target >=90%). Cover auth OTP, RBAC denial, CRUD pagination/search/filter, Multer 5MB & MIME checks, Razorpay success/failure/refund, audit log creation, and SQLi/XSS rejection.
- **Infrastructure (`/infra/sam_template_prod.json`)**: AWS SAM JSON CloudFormation template defining Cognito User Pool (Email OTP), DynamoDB `StockFlowTable`, Private S3 Bucket, Lambda API function, and HTTP API Gateway.
- **History Tracking (`.agents/history/`)**: Log each implemented feature with summary, architectural notes, and likely interview questions.
