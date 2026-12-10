const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  STAFF: 'STAFF',
  VIEWER: 'VIEWER',
});

const INVENTORY_STATUS = Object.freeze({
  IN_STOCK: 'IN_STOCK',
  LOW_STOCK: 'LOW_STOCK',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
});

const TASK_STATUS = Object.freeze({
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
});

const PAYMENT_STATUS = Object.freeze({
  CREATED: 'CREATED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
});

const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB strict limit

module.exports = {
  ROLES,
  INVENTORY_STATUS,
  TASK_STATUS,
  PAYMENT_STATUS,
  ALLOWED_UPLOAD_MIMES,
  MAX_UPLOAD_BYTES,
};
