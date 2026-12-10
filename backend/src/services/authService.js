const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const {
  SignUpCommand,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
} = require('@aws-sdk/client-cognito-identity-provider');
const env = require('../config/env');
const { ROLES } = require('../config/constants');
const { getCognitoClient, emailDispatcher } = require('../config/awsClients');
const userDao = require('../dao/userDao');
const auditService = require('./auditService');
const {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} = require('../utils/errors');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashOtp(otp) {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(String(otp)).digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 999999));
}

function signAccessToken(user) {
  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

const authService = {
  register: async ({ name, email, password, role = ROLES.STAFF }) => {
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await userDao.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const userId = uuidv4();
    const now = new Date().toISOString();

    if (!env.USE_LOCAL_MOCK_AWS) {
      await getCognitoClient().send(
        new SignUpCommand({
          ClientId: env.COGNITO_CLIENT_ID,
          Username: normalizedEmail,
          Password: password,
          UserAttributes: [
            { Name: 'email', Value: normalizedEmail },
            { Name: 'name', Value: name },
            { Name: 'custom:role', Value: role },
          ],
        })
      );
    }

    const user = await userDao.createUser({
      userId,
      name,
      email: normalizedEmail,
      role,
      passwordHash: hashPassword(password),
      isVerified: false,
      createdAt: now,
      updatedAt: now,
    });

    let devOtpHint;
    if (env.USE_LOCAL_MOCK_AWS) {
      const otp = generateSixDigitOtp();
      await userDao.saveOtp({
        email: normalizedEmail,
        purpose: 'REGISTER',
        otpHash: hashOtp(otp),
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      await emailDispatcher.sendEmail({
        to: normalizedEmail,
        subject: 'StockFlow Registration Verification OTP',
        text: `Your StockFlow registration verification code is ${otp}. It expires in 5 minutes.`,
      });
      if (env.NODE_ENV !== 'production') {
        devOtpHint = otp;
      }
    }

    await auditService.logAction({
      actor: { userId, email: normalizedEmail, role },
      action: 'USER_REGISTERED',
      entityType: 'USER',
      entityId: userId,
      after: { email: normalizedEmail, role },
    });

    return {
      userId: user.userId,
      email: user.email,
      name: user.name,
      role: user.role,
      otpRequired: true,
      ...(devOtpHint ? { devOtpHint } : {}),
    };
  },

  verifyRegistrationOtp: async ({ email, otp }) => {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await userDao.findByEmail(normalizedEmail);
    if (!user) {
      throw new NotFoundError('User account not found');
    }

    if (!env.USE_LOCAL_MOCK_AWS) {
      await getCognitoClient().send(
        new ConfirmSignUpCommand({
          ClientId: env.COGNITO_CLIENT_ID,
          Username: normalizedEmail,
          ConfirmationCode: otp,
        })
      );
    } else {
      const otpRecord = await userDao.getOtp({ email: normalizedEmail, purpose: 'REGISTER' });
      if (!otpRecord || otpRecord.expiresAt < Date.now()) {
        throw new BadRequestError('OTP has expired or was not requested');
      }
      if (otpRecord.otpHash !== hashOtp(otp)) {
        throw new BadRequestError('Invalid verification OTP');
      }
      await userDao.deleteOtp({ email: normalizedEmail, purpose: 'REGISTER' });
    }

    const updatedUser = await userDao.createUser({
      ...user,
      isVerified: true,
      updatedAt: new Date().toISOString(),
    });

    await auditService.logAction({
      actor: { userId: updatedUser.userId, email: updatedUser.email, role: updatedUser.role },
      action: 'USER_EMAIL_VERIFIED',
      entityType: 'USER',
      entityId: updatedUser.userId,
    });

    return {
      verified: true,
      email: updatedUser.email,
    };
  },

  requestLoginOtp: async ({ email, password }) => {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await userDao.findByEmail(normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedError('Invalid email or password');
    }
    if (!user.isVerified) {
      throw new UnauthorizedError('Please verify your email OTP before logging in');
    }

    if (!env.USE_LOCAL_MOCK_AWS) {
      const authRes = await getCognitoClient().send(
        new InitiateAuthCommand({
          ClientId: env.COGNITO_CLIENT_ID,
          AuthFlow: 'CUSTOM_AUTH',
          AuthParameters: { USERNAME: normalizedEmail },
        })
      );
      return {
        otpRequired: true,
        session: authRes.Session,
        email: normalizedEmail,
      };
    }

    const otp = generateSixDigitOtp();
    await userDao.saveOtp({
      email: normalizedEmail,
      purpose: 'LOGIN',
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    await emailDispatcher.sendEmail({
      to: normalizedEmail,
      subject: 'StockFlow Login OTP Verification',
      text: `Your StockFlow login OTP code is ${otp}. It expires in 5 minutes.`,
    });

    return {
      otpRequired: true,
      session: `local-session-${user.userId}`,
      email: normalizedEmail,
      ...(env.NODE_ENV !== 'production' ? { devOtpHint: otp } : {}),
    };
  },

  verifyLoginOtp: async ({ email, otp, session }) => {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await userDao.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid authentication request');
    }

    if (!env.USE_LOCAL_MOCK_AWS) {
      const challengeRes = await getCognitoClient().send(
        new RespondToAuthChallengeCommand({
          ClientId: env.COGNITO_CLIENT_ID,
          ChallengeName: 'CUSTOM_CHALLENGE',
          Session: session,
          ChallengeResponses: {
            USERNAME: normalizedEmail,
            ANSWER: otp,
          },
        })
      );
      if (!challengeRes.AuthenticationResult) {
        throw new UnauthorizedError('Invalid login OTP');
      }
    } else {
      const otpRecord = await userDao.getOtp({ email: normalizedEmail, purpose: 'LOGIN' });
      if (!otpRecord || otpRecord.expiresAt < Date.now()) {
        throw new UnauthorizedError('Login OTP expired or not requested');
      }
      if (otpRecord.otpHash !== hashOtp(otp)) {
        throw new UnauthorizedError('Invalid login OTP');
      }
      await userDao.deleteOtp({ email: normalizedEmail, purpose: 'LOGIN' });
    }

    const token = signAccessToken(user);

    await auditService.logAction({
      actor: { userId: user.userId, email: user.email, role: user.role },
      action: 'USER_LOGGED_IN',
      entityType: 'USER',
      entityId: user.userId,
    });

    return {
      token,
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  },

  getProfile: async (userId) => {
    const user = await userDao.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
    };
  },
};

module.exports = authService;
