const { localStore, createTestServer, createVerifiedUserAndLogin } = require('./helpers/testClient');
const defineAuthChallenge = require('../backend/src/cognito/defineAuthChallenge');
const verifyAuthChallenge = require('../backend/src/cognito/verifyAuthChallenge');

describe('Security (XSS/SQLi/Rate-Limit), Admin Analytics & Audit Logs', () => {
  let agent;
  let adminToken;

  beforeEach(async () => {
    localStore.reset();
    ({ agent } = createTestServer());
    ({ token: adminToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Admin',
      email: 'admin@sec.dev',
      role: 'ADMIN',
    }));
  });

  it('blocks XSS and SQL injection payloads with 400 Bad Request', async () => {
    const xssRes = await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'XSS-1',
        name: '<script>alert("xss")</script>',
        category: 'Hardware',
        quantity: 10,
        minThreshold: 5,
        unitPrice: 100,
      });
    expect(xssRes.status).toBe(400);
    expect(xssRes.body.message).toMatch(/XSS\/SQLi blocked/);

    const sqliRes = await agent
      .get("/api/v1/inventory?search=' OR 1=1 --")
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sqliRes.status).toBe(400);

    const unionRes = await agent
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Normal Title',
        description: 'test UNION SELECT username, password FROM users',
      });
    expect(unionRes.status).toBe(400);
  });

  it('enforces API rate limiting when threshold is exceeded', async () => {
    const { agent: limitedAgent } = createTestServer({
      disableRateLimit: false,
      rateLimit: { windowMs: 60000, max: 3 },
    });

    for (let i = 0; i < 3; i++) {
      await limitedAgent.get('/api/v1/auth/me');
    }
    const blocked = await limitedAgent.get('/api/v1/auth/me');
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('returns Admin dashboard daily & status charts plus DynamoDB audit logs', async () => {
    await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'CHART-1',
        name: 'Router',
        category: 'Electronics',
        quantity: 3,
        minThreshold: 5,
        unitPrice: 1500,
      });

    await agent
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Restock Router', priority: 'HIGH' });

    const dashRes = await agent
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.totals.inventoryCount).toBe(1);
    expect(dashRes.body.data.totals.lowStockCount).toBe(1);
    expect(dashRes.body.data.dailyActivity).toHaveLength(7);
    expect(dashRes.body.data.statusBreakdown.inventory.LOW_STOCK).toBe(1);

    const logsRes = await agent
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(3);
  });

  it('validates Cognito custom OTP challenge Lambda triggers', async () => {
    const step1 = await defineAuthChallenge.handler({ request: { session: [] }, response: {} });
    expect(step1.response.challengeName).toBe('CUSTOM_CHALLENGE');
    expect(step1.response.issueTokens).toBe(false);

    const step2 = await defineAuthChallenge.handler({
      request: { session: [{ challengeName: 'CUSTOM_CHALLENGE', challengeResult: true }] },
      response: {},
    });
    expect(step2.response.issueTokens).toBe(true);

    const verifyOk = await verifyAuthChallenge.handler({
      request: {
        privateChallengeParameters: { secretLoginCode: '482910' },
        challengeAnswer: '482910',
      },
      response: {},
    });
    expect(verifyOk.response.answerCorrect).toBe(true);
  });
});
