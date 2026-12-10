# History 02 — AWS SAM Infrastructure (`sam_template_prod.json`)

## What Was Implemented
- Created `/infra/sam_template_prod.json` in CloudFormation/SAM JSON format with zero EC2 instances:
  - **AWS Cognito User Pool** (`StockFlowUserPool`) with `UsernameAttributes: ["email"]`, `AutoVerifiedAttributes: ["email"]`, email verification OTP template, and custom auth Lambda triggers (`DefineAuthChallenge`, `CreateAuthChallenge`, `VerifyAuthChallengeResponse`) so email OTP works at both registration and login.
  - **DynamoDB Single Table** (`StockFlowTable`) in `PAY_PER_REQUEST` mode with `PK`/`SK` and `GSI1` (`GSI1PK`/`GSI1SK`) plus Point-In-Time Recovery.
  - **Private S3 Bucket** (`StockFlowPrivateBucket`) with all public access blocked, AES-256 encryption, and CORS for pre-signed URLs.
  - **AWS Lambda + HTTP API Gateway** (`StockFlowApiFunction`, `StockFlowHttpApi`) running Node.js 22.
  - **AWS Amplify App** (`StockFlowAmplifyApp`, `StockFlowAmplifyBranch`) conditioned on `GitHubRepoUrl` for Next.js App Router SSR/WEB_COMPUTE hosting.
- Added `/amplify.yml` and `/infra/deploy.ps1`.

## Interview Questions
1. **Why block all public access on S3 and use pre-signed URLs instead?**
   - Pre-signed URLs authorize temporary, IAM-signed access to specific objects without exposing the bucket publicly or proxying large binaries through Lambda.
2. **How does Cognito handle Email OTP for both registration and login?**
   - Registration uses Cognito's built-in `SignUp` + `ConfirmSignUp` email verification code (`AutoVerifiedAttributes: ["email"]`). Passwordless/OTP login uses `CUSTOM_AUTH` (`DefineAuthChallenge` -> `CreateAuthChallenge` via SES -> `VerifyAuthChallengeResponse`).
