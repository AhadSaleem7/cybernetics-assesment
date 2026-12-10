const { z } = require('zod');
const { ROLES, INVENTORY_STATUS, TASK_STATUS } = require('../config/constants');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(100),
  role: z.enum([ROLES.ADMIN, ROLES.STAFF, ROLES.VIEWER]).default(ROLES.STAFF),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  session: z.string().optional(),
});

const loginRequestSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(100).optional().default(''),
  status: z.string().max(40).optional().default(''),
  category: z.string().max(60).optional().default(''),
  priority: z.string().max(20).optional().default(''),
});

const createInventorySchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  quantity: z.coerce.number().int().min(0),
  minThreshold: z.coerce.number().int().min(0).default(10),
  unitPrice: z.coerce.number().min(0).default(0),
  attachmentKey: z.string().max(255).nullable().optional(),
  offlineClientId: z.string().max(80).nullable().optional(),
});

const updateInventorySchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  quantity: z.coerce.number().int().min(0).optional(),
  minThreshold: z.coerce.number().int().min(0).optional(),
  unitPrice: z.coerce.number().min(0).optional(),
  attachmentKey: z.string().max(255).nullable().optional(),
});

const adjustStockSchema = z.object({
  delta: z.coerce.number().int().refine((v) => v !== 0, 'Delta cannot be zero'),
});

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(500).optional().default(''),
  status: z.enum([TASK_STATUS.PENDING, TASK_STATUS.IN_PROGRESS, TASK_STATUS.COMPLETED]).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().default('MEDIUM'),
  assignedTo: z.string().trim().max(120).optional(),
  linkedItemId: z.string().max(80).nullable().optional(),
  attachmentKey: z.string().max(255).nullable().optional(),
  offlineClientId: z.string().max(80).nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(500).optional(),
  status: z.enum([TASK_STATUS.PENDING, TASK_STATUS.IN_PROGRESS, TASK_STATUS.COMPLETED]).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  assignedTo: z.string().trim().max(120).optional(),
  attachmentKey: z.string().max(255).nullable().optional(),
});

const offlineSyncSchema = z.object({
  operations: z
    .array(
      z.object({
        offlineClientId: z.string().min(1).max(80),
        type: z.enum(['CREATE_TASK', 'CREATE_INVENTORY', 'ADJUST_STOCK', 'UPDATE_TASK_STATUS']),
        payload: z.record(z.any()),
      })
    )
    .max(50),
});

const createPaymentOrderSchema = z.object({
  amountInr: z.coerce.number().positive().max(1000000),
  description: z.string().trim().min(2).max(200),
});

const verifyPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  razorpayPaymentId: z.string().max(80).optional(),
  razorpaySignature: z.string().max(200).optional(),
  simulateOutcome: z.enum(['SUCCESS', 'FAILURE']).optional(),
  failureReason: z.string().max(200).optional(),
});

const refundPaymentSchema = z.object({
  reason: z.string().trim().min(2).max(200).optional(),
});

module.exports = {
  registerSchema,
  verifyOtpSchema,
  loginRequestSchema,
  listQuerySchema,
  createInventorySchema,
  updateInventorySchema,
  adjustStockSchema,
  createTaskSchema,
  updateTaskSchema,
  offlineSyncSchema,
  createPaymentOrderSchema,
  verifyPaymentSchema,
  refundPaymentSchema,
  INVENTORY_STATUS,
};
