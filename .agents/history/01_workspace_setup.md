# History 01 — Workspace & AI Agent Setup

## What Was Implemented
- Initialized Git repository on `main` branch.
- Created `.gitignore` and `.env.example` keeping all AWS, Cognito, SES, and Razorpay secrets out of version control.
- Added `.agents/skills/skills.yaml` and `.agents/skills/instructions.md` covering:
  - Concise assignment requirements for **StockFlow (Real-time Task & Inventory SaaS)**.
  - Single-table AWS DynamoDB schema design (`StockFlowTable`).
  - Backend Controller-Service-DAO architecture on AWS Lambda + API Gateway + Multer S3.
  - Next.js App Router architecture (`src/app`, `src/features`, `src/components`, `src/lib`).
  - React Native Expo feature-first offline-ready architecture.
  - Postman Collection JSON requirement.

## Interview Questions
1. **Why use DynamoDB single-table design instead of multiple tables?**
   - Single-table design reduces cross-table joins/round-trips, shares provisioned/on-demand capacity efficiently, and leverages composite primary keys (`PK`, `SK`) plus GSIs (`GSI1PK`, `GSI1SK`) for predictable O(1) or single-query access patterns at millisecond latency.
2. **Why keep secrets in `.env` and validate them with Zod?**
   - Keeps credentials out of Git history and fails fast at startup if required environment variables are missing or malformed.
