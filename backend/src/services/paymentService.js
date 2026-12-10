const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const { PAYMENT_STATUS } = require('../config/constants');
const paymentDao = require('../dao/paymentDao');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const realtimeBus = require('../utils/realtimeBus');
const { BadRequestError, NotFoundError } = require('../utils/errors');

function generateRazorpaySignature(orderId, paymentId) {
  return crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

const paymentService = {
  listPayments: async () => {
    return paymentDao.listAll();
  },

  createOrder: async ({ amountInr, description }, actor) => {
    const paymentId = uuidv4();
    const razorpayOrderId = `order_${paymentId.replace(/-/g, '').slice(0, 14)}`;
    const now = new Date().toISOString();

    const payment = {
      paymentId,
      razorpayOrderId,
      razorpayPaymentId: null,
      amountInr,
      amountPaise: Math.round(amountInr * 100),
      currency: 'INR',
      description,
      status: PAYMENT_STATUS.CREATED,
      failureReason: null,
      refundId: null,
      userId: actor.userId,
      userEmail: actor.email,
      createdAt: now,
      updatedAt: now,
    };

    await paymentDao.putPayment(payment);

    await auditService.logAction({
      actor,
      action: 'PAYMENT_ORDER_CREATED',
      entityType: 'PAYMENT',
      entityId: paymentId,
      after: { razorpayOrderId, amountInr, status: PAYMENT_STATUS.CREATED },
    });

    return {
      ...payment,
      razorpayKeyId: env.RAZORPAY_KEY_ID,
    };
  },

  verifyOrSimulatePayment: async (
    { paymentId, razorpayPaymentId, razorpaySignature, simulateOutcome, failureReason },
    actor
  ) => {
    const existing = await paymentDao.findById(paymentId);
    if (!existing) throw new NotFoundError('Payment order not found');

    if (existing.status === PAYMENT_STATUS.REFUNDED) {
      throw new BadRequestError('Cannot modify an already refunded payment');
    }

    const now = new Date().toISOString();
    const resolvedPaymentId =
      razorpayPaymentId || `pay_${uuidv4().replace(/-/g, '').slice(0, 14)}`;

    let isSuccess = false;
    if (simulateOutcome === 'FAILURE') {
      isSuccess = false;
    } else if (simulateOutcome === 'SUCCESS') {
      isSuccess = true;
    } else if (razorpaySignature) {
      const expected = generateRazorpaySignature(existing.razorpayOrderId, resolvedPaymentId);
      isSuccess = expected === razorpaySignature;
    } else {
      throw new BadRequestError('Provide either a Razorpay signature or simulateOutcome');
    }

    const updated = {
      ...existing,
      razorpayPaymentId: resolvedPaymentId,
      status: isSuccess ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.FAILED,
      failureReason: isSuccess
        ? null
        : failureReason || 'Bank authorization declined (Razorpay Test Failure)',
      updatedAt: now,
    };

    await paymentDao.putPayment(updated);

    await auditService.logAction({
      actor,
      action: isSuccess ? 'PAYMENT_SUCCEEDED' : 'PAYMENT_FAILED',
      entityType: 'PAYMENT',
      entityId: paymentId,
      before: existing,
      after: updated,
    });

    await notificationService.notifyUser({
      userId: actor.userId,
      email: actor.email,
      title: isSuccess
        ? `Payment Confirmed (INR ${existing.amountInr})`
        : `Payment Failed (INR ${existing.amountInr})`,
      message: isSuccess
        ? `Razorpay test payment ${resolvedPaymentId} for "${existing.description}" succeeded.`
        : `Razorpay test payment failed: ${updated.failureReason}`,
      severity: isSuccess ? 'INFO' : 'WARNING',
      sendEmail: true,
    });

    realtimeBus.publish('PAYMENT_UPDATED', updated);
    return updated;
  },

  refundPayment: async ({ paymentId, reason }, actor) => {
    const existing = await paymentDao.findById(paymentId);
    if (!existing) throw new NotFoundError('Payment record not found');

    if (existing.status !== PAYMENT_STATUS.PAID) {
      throw new BadRequestError('Only PAID transactions can be refunded');
    }

    const refundId = `rfnd_${uuidv4().replace(/-/g, '').slice(0, 14)}`;
    const updated = {
      ...existing,
      status: PAYMENT_STATUS.REFUNDED,
      refundId,
      failureReason: reason || 'Customer/Admin requested refund',
      updatedAt: new Date().toISOString(),
    };

    await paymentDao.putPayment(updated);

    await auditService.logAction({
      actor,
      action: 'PAYMENT_REFUNDED',
      entityType: 'PAYMENT',
      entityId: paymentId,
      before: existing,
      after: updated,
    });

    await notificationService.notifyUser({
      userId: actor.userId,
      email: actor.email,
      title: `Refund Issued (INR ${existing.amountInr})`,
      message: `Refund ${refundId} processed for order ${existing.razorpayOrderId}.`,
      severity: 'INFO',
      sendEmail: true,
    });

    realtimeBus.publish('PAYMENT_UPDATED', updated);
    return updated;
  },
};

module.exports = paymentService;
