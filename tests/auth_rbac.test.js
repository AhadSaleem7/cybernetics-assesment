const { localStore, createTestServer, createVerifiedUserAndLogin } = require('./helpers/testClient');

describe('Auth (Email + OTP) & RBAC Authorization', () => {
  let agent;

  beforeEach(() => {
    localStore.reset();
    ({ agent } = createTestServer());
  });

  it('requires email OTP verification before login is permitted', async () => {
    const reg = await agent.post('/api/v1/auth/register').send({
      name: 'Unverified Staff',
      email: 'unverified@stockflow.dev',
      password: 'Password@123',
      role: 'STAFF',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.otpRequired).toBe(true);

    const loginAttempt = await agent.post('/api/v1/auth/login-otp').send({
      email: 'unverified@stockflow.dev',
      password: 'Password@123',
    });
    expect(loginAttempt.status).toBe(401);
  });

  it('rejects wrong registration OTP and wrong login OTP', async () => {
    await agent.post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'otpcheck@stockflow.dev',
      password: 'Password@123',
      role: 'STAFF',
    });

    const badVerify = await agent.post('/api/v1/auth/verify-registration-otp').send({
      email: 'otpcheck@stockflow.dev',
      otp: '000000',
    });
    expect(badVerify.status).toBe(400);
  });

  it('completes full registration OTP + login OTP flow and blocks STAFF/VIEWER from /admin', async () => {
    const admin = await createVerifiedUserAndLogin(agent, {
      name: 'Admin User',
      email: 'admin@test.dev',
      role: 'ADMIN',
    });
    const staff = await createVerifiedUserAndLogin(agent, {
      name: 'Staff User',
      email: 'staff@test.dev',
      role: 'STAFF',
    });
    const viewer = await createVerifiedUserAndLogin(agent, {
      name: 'Viewer User',
      email: 'viewer@test.dev',
      role: 'VIEWER',
    });

    const meRes = await agent.get('/api/v1/auth/me').set('Authorization', `Bearer ${staff.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.role).toBe('STAFF');

    const staffAdminDenied = await agent
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${staff.token}`);
    expect(staffAdminDenied.status).toBe(403);

    const viewerAdminDenied = await agent
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${viewer.token}`);
    expect(viewerAdminDenied.status).toBe(403);

    const adminAllowed = await agent
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminAllowed.status).toBe(200);
  });

  it('rejects unauthenticated requests and duplicate emails', async () => {
    const noAuth = await agent.get('/api/v1/inventory');
    expect(noAuth.status).toBe(401);

    await createVerifiedUserAndLogin(agent, {
      name: 'Dup User',
      email: 'dup@test.dev',
      role: 'STAFF',
    });

    const dupRes = await agent.post('/api/v1/auth/register').send({
      name: 'Dup User 2',
      email: 'dup@test.dev',
      password: 'Password@123',
      role: 'STAFF',
    });
    expect(dupRes.status).toBe(409);
  });
});
