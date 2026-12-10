# StockFlow — Real-Time Task & Inventory SaaS (AWS Serverless + Next.js + Expo)

StockFlow is a production-grade, 100% AWS serverless Real-Time Task & Inventory Management platform (zero EC2 instances) with a **Next.js App Router** web client and an **offline-first React Native (Expo)** Android client.

---

## 1. Architecture Overview

```text
+-----------------------+      +---------------------------+
|   Next.js 15 Web App  |      | React Native (Expo) APK   |
|  (AWS Amplify SSR)    |      | Offline Cache + Sync Queue|
+-----------+-----------+      +-------------+-------------+
            |                                |
            +---------------+----------------+
                            | HTTPS + JWT / SSE
                            v
               +-------------------------+
               | AWS API Gateway (HTTP)  |
               +------------+------------+
                            |
                            v
               +-------------------------+
               | AWS Lambda (Node.js 22) |
               | Express + serverless-http|
               +---+--------+--------+---+
                   |        |        |
         +---------+   +----+----+   +----------+
         v             v         v              v
  +-------------+ +---------+ +---------+ +-----------+
  |  DynamoDB   | | Private | | Cognito | | Amazon SES|
  | Single-Table| | S3Bucket| |Email OTP| |  Emails   |
  +-------------+ +---------+ +---------+ +-----------+
```

### Folder Structure
- `backend/` — Express-on-Lambda API (`Controller -> Service -> DAO -> DynamoDB/S3`), Multer uploads, Zod + XSS/SQLi security validator, rate limiter, SSE real-time stream.
- `frontend-web/` — Next.js App Router (`src/app`, `src/features`, `src/components`, `src/lib`), Tailwind CSS, RBAC middleware blocking non-admins from `/admin`, SVG analytics charts.
- `frontend-mobile/` — Expo Router TypeScript mobile app with `AsyncStorage` cache, `NetInfo` offline mutation queue, auto-sync, document picker upload, and EAS APK profile.
- `infra/` — `sam_template_prod.json` (AWS SAM JSON CloudFormation template: Cognito Email OTP, DynamoDB, Private S3, Lambda, HTTP API Gateway, Amplify) + `deploy.ps1`.
- `postman/` — `StockFlow_API.postman_collection.json` covering all endpoints.
- `tests/` — Jest + Supertest integration & security test suite (>85% statement/line coverage).
- `.agents/` — AI coding instructions, skills config, and feature history + interview prep.

---

## 2. Run Locally in < 10 Minutes

### Prerequisites
- Node.js `>= 20.9` (verified with `v22.12.0`)
- npm `>= 10`

### Step 1: Configure Environment
```bash
cp .env.example .env
```
By default, `.env.example` sets `USE_LOCAL_MOCK_AWS=true` so you can run, seed 1,200 records, and test every flow locally without provisioning AWS first.

### Step 2: Install, Seed 1,200+ Records & Start Backend
```bash
cd backend
npm install
npm run seed
npm run dev
```
The API starts at `http://localhost:5001` with 1,200 inventory SKUs, 25 tasks, 3 Razorpay test records, and 3 verified demo accounts (`Password@123`):
- **Admin**: `admin@stockflow.dev`
- **Staff**: `staff@stockflow.dev`
- **Viewer**: `viewer@stockflow.dev`

### Step 3: Start Next.js Web App
```bash
cd frontend-web
npm install
npm run dev
```
Open `http://localhost:3000`. Sign in with `admin@stockflow.dev` / `Password@123` and enter the 6-digit Email OTP displayed in the dev hint banner (or sent via SES in production).

### Step 4: Run Automated Backend Tests & Coverage
```bash
cd backend
npm test
```

### Step 5: Start React Native (Expo) Mobile App
```bash
cd frontend-mobile
npm install
npx expo start
```
Press `a` for Android Emulator (`http://10.0.2.2:5001/api/v1`) or scan the QR code in Expo Go (set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5001/api/v1` for physical devices).

---

## 3. AWS Production Deployment (SAM + Amplify — Zero EC2)

### Deploy Backend, Cognito Email OTP, DynamoDB & Private S3
```powershell
cd infra
sam validate --template-file sam_template_prod.json
sam build --template-file sam_template_prod.json
sam deploy --stack-name stockflow-prod --region ap-south-1 --capabilities CAPABILITY_IAM --resolve-s3 --parameter-overrides EnvironmentName=prod JwtSecret=<STRONG_SECRET> SesFromEmail=<VERIFIED_SES_EMAIL>
```
To also provision **AWS Amplify** automatically from the same template, pass:
```powershell
GitHubRepoUrl=https://github.com/<user>/<repo> GitHubAccessToken=<GITHUB_PAT>
```
Check stack outputs for `ApiEndpoint`, `CognitoUserPoolId`, `CognitoClientId`, `DynamoDBTableName`, `S3PrivateBucketName`, and `AmplifyWebUrl`.

---

## 4. Generating the Android APK (React Native Expo)

```bash
cd frontend-mobile
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```
- **Exact Build Output**: EAS Cloud generates a standalone signed `.apk` (configured via `"buildType": "apk"` in `frontend-mobile/eas.json`) and prints the direct `.apk` download link + QR code.
- **Local Gradle APK Alternative** (requires Android Studio / SDK 35 + `ANDROID_HOME`):
  ```bash
  npx expo prebuild --platform android
  cd android && ./gradlew assembleRelease
  # Generated APK path:
  # frontend-mobile/android/app/build/outputs/apk/release/app-release.apk
  ```
- **Install on Android Phone**: Download the `.apk`, allow *"Install unknown apps"* in Android Settings, tap to install, or run `adb install app-release.apk`.

---

## 5. Monthly AWS Cost Estimate (100% Serverless Free-Tier Friendly)

| AWS Service | Usage Assumption (MVP / 1K–10K req/day) | Est. Monthly Cost (USD) |
|---|---|---|
| **AWS Lambda** | 250K invocations/mo, 512MB, ~150ms avg | **$0.00** (within 1M free requests) |
| **API Gateway (HTTP API)** | 250K requests/mo | **~$0.25** (free tier 1M/mo first 12 mo) |
| **Amazon DynamoDB** | On-Demand (`PAY_PER_REQUEST`), ~10 MB | **~$0.30** (within 25 GB free tier) |
| **Amazon S3 (Private)** | 5 GB invoices/photos + pre-signed GETs | **~$0.15** |
| **AWS Cognito** | < 50,000 MAUs (Email OTP) | **$0.00** (free tier) |
| **Amazon SES** | ~1,000 transactional/OTP emails | **~$0.10** |
| **AWS Amplify Hosting** | Next.js SSR + CDN (15 GB served) | **~$0.50–$2.00** |
| **Total Estimated Cost** | **Zero idle EC2 cost** | **~$1.30 – $3.00 / month** |

---

## 6. If I Had 1 More Week (Roadmap)
1. **API Gateway WebSocket API**: Replace HTTP SSE with bidirectional API Gateway WebSockets + DynamoDB connection table (`CONN#<id>`) for multi-instance Lambda fan-out at scale.
2. **Real-Time Barcode Scanner**: Integrate `expo-camera` barcode scanning on mobile to adjust SKU counts in 1 tap offline.
3. **Playwright E2E & Lighthouse CI**: Add automated Playwright browser tests and GitHub Actions CI/CD running Jest coverage + Next.js build + Lighthouse audits on every PR.
4. **S3 Direct Pre-Signed PUT**: Move large file uploads to direct browser-to-S3 pre-signed PUT URLs with S3 EventBridge virus/metadata scanning.
