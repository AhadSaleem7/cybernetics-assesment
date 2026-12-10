const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/rbacMiddleware');
const { validateBody } = require('../middlewares/securityValidator');
const { ROLES } = require('../config/constants');
const {
  createPaymentOrderSchema,
  verifyPaymentSchema,
  refundPaymentSchema,
} = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRole(ROLES.ADMIN, ROLES.STAFF), paymentController.list);
router.post(
  '/orders',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(createPaymentOrderSchema),
  paymentController.createOrder
);
router.post(
  '/verify',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(verifyPaymentSchema),
  paymentController.verifyOrSimulate
);
router.post(
  '/:paymentId/refund',
  requireRole(ROLES.ADMIN),
  validateBody(refundPaymentSchema),
  paymentController.refund
);

module.exports = router;
