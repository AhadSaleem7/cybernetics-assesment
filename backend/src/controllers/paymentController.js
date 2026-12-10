const paymentService = require('../services/paymentService');

const paymentController = {
  list: async (_req, res, next) => {
    try {
      const data = await paymentService.listPayments();
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  createOrder: async (req, res, next) => {
    try {
      const data = await paymentService.createOrder(req.validatedBody, req.user);
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  verifyOrSimulate: async (req, res, next) => {
    try {
      const data = await paymentService.verifyOrSimulatePayment(req.validatedBody, req.user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  refund: async (req, res, next) => {
    try {
      const data = await paymentService.refundPayment(
        { paymentId: req.params.paymentId, reason: req.validatedBody.reason },
        req.user
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = paymentController;
