const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5001),
  USE_LOCAL_MOCK_AWS: z
    .string()
    .optional()
    .transform((v) => v === 'true' || (v !== 'false' && process.env.NODE_ENV !== 'production')),
  AWS_REGION: z.string().default('ap-south-1'),
  DYNAMODB_TABLE_NAME: z.string().default('StockFlowTable'),
  S3_PRIVATE_BUCKET_NAME: z.string().default('stockflow-private-uploads-dev'),
  COGNITO_USER_POOL_ID: z.string().default('ap-south-1_localPool'),
  COGNITO_CLIENT_ID: z.string().default('localClientId'),
  JWT_SECRET: z.string().min(8).default('stockflow-dev-jwt-secret-change-me'),
  JWT_EXPIRES_IN: z.string().default('2h'),
  SES_FROM_EMAIL: z.string().default('noreply@stockflow.example.com'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  RAZORPAY_KEY_ID: z.string().default('rzp_test_placeholder'),
  RAZORPAY_KEY_SECRET: z.string().default('rzp_test_secret_placeholder'),
  CORS_ORIGIN: z.string().default('*'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

module.exports = parsed.data;
