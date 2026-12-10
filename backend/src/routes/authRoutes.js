const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middlewares/authMiddleware');
const { validateBody } = require('../middlewares/securityValidator');
const {
  registerSchema,
  verifyOtpSchema,
  loginRequestSchema,
} = require('../validators/schemas');

const router = express.Router();

router.post('/register', validateBody(registerSchema), authController.register);
router.post('/verify-registration-otp', validateBody(verifyOtpSchema), authController.verifyRegistrationOtp);
router.post('/login-otp', validateBody(loginRequestSchema), authController.requestLoginOtp);
router.post('/verify-login-otp', validateBody(verifyOtpSchema), authController.verifyLoginOtp);
router.get('/me', authenticate, authController.me);

module.exports = router;
