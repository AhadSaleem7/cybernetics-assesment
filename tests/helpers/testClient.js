process.env.NODE_ENV = 'test';
process.env.USE_LOCAL_MOCK_AWS = 'true';
process.env.JWT_SECRET = 'test-jwt-secret-stockflow-12345';
process.env.RAZORPAY_KEY_SECRET = 'test-razorpay-secret';

const request = require('supertest');
const createApp = require('../../backend/src/app');
const localStore = require('../../backend/src/config/localStore');

function createTestServer(options = { disableRateLimit: true }) {
  const app = createApp(options);
  return { app, agent: request(app) };
}

async function createVerifiedUserAndLogin(agent, { name, email, password = 'Password@123', role = 'STAFF' }) {
  const regRes = await agent.post('/api/v1/auth/register').send({
    name,
    email,
    password,
    role,
  });
  expect(regRes.status).toBe(201);
  const regOtp = regRes.body.data.devOtpHint;

  const verifyReg = await agent.post('/api/v1/auth/verify-registration-otp').send({
    email,
    otp: regOtp,
  });
  expect(verifyReg.status).toBe(200);

  const loginReq = await agent.post('/api/v1/auth/login-otp').send({
    email,
    password,
  });
  expect(loginReq.status).toBe(200);
  const loginOtp = loginReq.body.data.devOtpHint;
  const session = loginReq.body.data.session;

  const verifyLogin = await agent.post('/api/v1/auth/verify-login-otp').send({
    email,
    otp: loginOtp,
    session,
  });
  expect(verifyLogin.status).toBe(200);

  return {
    token: verifyLogin.body.data.token,
    user: verifyLogin.body.data.user,
  };
}

module.exports = {
  localStore,
  createTestServer,
  createVerifiedUserAndLogin,
};
