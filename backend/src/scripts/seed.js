const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const localStore = require('../config/localStore');
const userDao = require('../dao/userDao');
const inventoryDao = require('../dao/inventoryDao');
const taskDao = require('../dao/taskDao');
const paymentDao = require('../dao/paymentDao');
const auditService = require('../services/auditService');
const notificationService = require('../services/notificationService');
const { ROLES, INVENTORY_STATUS, TASK_STATUS, PAYMENT_STATUS } = require('../config/constants');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

const CATEGORIES = ['Electronics', 'Hardware', 'Packaging', 'Office', 'Safety'];

async function seed() {
  localStore.reset();

  const now = Date.now();
  const demoUsers = [
    {
      userId: uuidv4(),
      name: 'Shop Owner Admin',
      email: 'admin@stockflow.dev',
      role: ROLES.ADMIN,
      passwordHash: hashPassword('Password@123'),
      isVerified: true,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      userId: uuidv4(),
      name: 'Warehouse Staff',
      email: 'staff@stockflow.dev',
      role: ROLES.STAFF,
      passwordHash: hashPassword('Password@123'),
      isVerified: true,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      userId: uuidv4(),
      name: 'Inventory Auditor',
      email: 'viewer@stockflow.dev',
      role: ROLES.VIEWER,
      passwordHash: hashPassword('Password@123'),
      isVerified: true,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
  ];

  for (const user of demoUsers) {
    await userDao.createUser(user);
  }

  const inventoryItems = [];
  for (let i = 1; i <= 1200; i++) {
    const category = CATEGORIES[i % CATEGORIES.length];
    const minThreshold = 15;
    const quantity = i % 15 === 0 ? 0 : i % 7 === 0 ? 8 : 25 + (i % 150);
    const status =
      quantity === 0
        ? INVENTORY_STATUS.OUT_OF_STOCK
        : quantity <= minThreshold
          ? INVENTORY_STATUS.LOW_STOCK
          : INVENTORY_STATUS.IN_STOCK;
    const dayOffset = i % 7;
    const createdAt = new Date(now - dayOffset * 86400000 - i * 1000).toISOString();

    inventoryItems.push({
      itemId: uuidv4(),
      sku: `SF-${String(i).padStart(4, '0')}`,
      name: `${category} Unit #${i}`,
      category,
      quantity,
      minThreshold,
      unitPrice: Number((99 + (i % 400) * 1.5).toFixed(2)),
      status,
      attachmentKey: null,
      updatedBy: 'admin@stockflow.dev',
      createdAt,
      updatedAt: createdAt,
    });
  }

  await inventoryDao.batchInsert(inventoryItems);

  const taskStatuses = [TASK_STATUS.PENDING, TASK_STATUS.IN_PROGRESS, TASK_STATUS.COMPLETED];
  const priorities = ['LOW', 'MEDIUM', 'HIGH'];
  for (let i = 1; i <= 25; i++) {
    const createdAt = new Date(now - (i % 7) * 86400000).toISOString();
    await taskDao.putTask({
      taskId: uuidv4(),
      title: `Restock & Audit Batch #${i}`,
      description: `Verify shelf count and scan invoice for batch ${i}`,
      status: taskStatuses[i % taskStatuses.length],
      priority: priorities[i % priorities.length],
      assignedTo: 'staff@stockflow.dev',
      linkedItemId: inventoryItems[i].itemId,
      attachmentKey: null,
      createdBy: 'admin@stockflow.dev',
      createdAt,
      updatedAt: createdAt,
    });
  }

  const samplePayments = [
    {
      paymentId: uuidv4(),
      razorpayOrderId: 'order_seed_paid_01',
      razorpayPaymentId: 'pay_seed_paid_01',
      amountInr: 4500,
      amountPaise: 450000,
      currency: 'INR',
      description: 'Electronics Restock PO #101',
      status: PAYMENT_STATUS.PAID,
      failureReason: null,
      refundId: null,
      userId: demoUsers[0].userId,
      userEmail: demoUsers[0].email,
      createdAt: new Date(now - 86400000).toISOString(),
      updatedAt: new Date(now - 86400000).toISOString(),
    },
    {
      paymentId: uuidv4(),
      razorpayOrderId: 'order_seed_fail_02',
      razorpayPaymentId: 'pay_seed_fail_02',
      amountInr: 1850,
      amountPaise: 185000,
      currency: 'INR',
      description: 'Packaging Bulk Order #102',
      status: PAYMENT_STATUS.FAILED,
      failureReason: 'Insufficient funds (Razorpay Test)',
      refundId: null,
      userId: demoUsers[1].userId,
      userEmail: demoUsers[1].email,
      createdAt: new Date(now - 43200000).toISOString(),
      updatedAt: new Date(now - 43200000).toISOString(),
    },
    {
      paymentId: uuidv4(),
      razorpayOrderId: 'order_seed_rfnd_03',
      razorpayPaymentId: 'pay_seed_rfnd_03',
      amountInr: 2200,
      amountPaise: 220000,
      currency: 'INR',
      description: 'Damaged Hardware Return #103',
      status: PAYMENT_STATUS.REFUNDED,
      failureReason: 'Vendor cancelled dispatch',
      refundId: 'rfnd_seed_03',
      userId: demoUsers[0].userId,
      userEmail: demoUsers[0].email,
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      updatedAt: new Date(now - 2 * 86400000).toISOString(),
    },
  ];

  for (const p of samplePayments) {
    await paymentDao.putPayment(p);
  }

  await notificationService.notifyUser({
    userId: demoUsers[0].userId,
    email: demoUsers[0].email,
    title: 'Low Stock Summary',
    message: 'Multiple SKUs seeded below minimum threshold. Review dashboard.',
    severity: 'WARNING',
    sendEmail: false,
  });

  await auditService.logAction({
    actor: demoUsers[0],
    action: 'DATABASE_SEEDED',
    entityType: 'SYSTEM',
    entityId: 'SEED_1200',
    after: { inventoryCount: 1200, taskCount: 25, paymentCount: 3 },
  });

  console.log('Seeded 1,200 inventory items, 25 tasks, 3 payments, and 3 demo users.');
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = seed;
