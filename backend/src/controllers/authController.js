const authService = require('../services/authService');

const authController = {
  register: async (req, res, next) => {
    try {
      const data = await authService.register(req.validatedBody);
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  verifyRegistrationOtp: async (req, res, next) => {
    try {
      const data = await authService.verifyRegistrationOtp(req.validatedBody);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  requestLoginOtp: async (req, res, next) => {
    try {
      const data = await authService.requestLoginOtp(req.validatedBody);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  verifyLoginOtp: async (req, res, next) => {
    try {
      const data = await authService.verifyLoginOtp(req.validatedBody);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  me: async (req, res, next) => {
    try {
      const data = await authService.getProfile(req.user.userId);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = authController;
