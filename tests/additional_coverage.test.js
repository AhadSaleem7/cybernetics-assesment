const { EventEmitter } = require('events');
const eventsController = require('../backend/src/controllers/eventsController');
const realtimeBus = require('../backend/src/utils/realtimeBus');
const { handler: lambdaHandler } = require('../backend/src/handler');
const { localStore, createTestServer, createVerifiedUserAndLogin } = require('./helpers/testClient');

describe('Extended Coverage — Tasks, Payments, Notifications, Uploads, Health & SSE', () => {
  let agent;
  let adminToken;
  let staffToken;

  beforeEach(async () => {
    localStore.reset();
    ({ agent } = createTestServer());
    ({ token: adminToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Admin',
      email: 'admin@ext.dev',
      role: 'ADMIN',
    }));
    ({ token: staffToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Staff',
      email: 'staff@ext.dev',
      role: 'STAFF',
    }));
  });

  it('handles health check, 404 routes, inventory update, and missing item errors', async () => {
    const health = await agent.get('/health');
    expect(health.status).toBe(200);
    expect(health.body.service).toBe('stockflow-api');

    const missingRoute = await agent.get('/api/v1/does-not-exist');
    expect(missingRoute.status).toBe(404);

    const created = await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'EXT-100',
        name: 'Pallet Jack',
        category: 'Hardware',
        quantity: 25,
        minThreshold: 5,
        unitPrice: 4500,
      });
    const itemId = created.body.data.itemId;

    const updated = await agent
      .put(`/api/v1/inventory/${itemId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Hydraulic Pallet Jack', quantity: 30 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Hydraulic Pallet Jack');

    const negAdjust = await agent
      .patch(`/api/v1/inventory/${itemId}/adjust`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ delta: -500 });
    expect(negAdjust.status).toBe(400);

    const notFound = await agent
      .get('/api/v1/inventory/non-existent-id')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(notFound.status).toBe(404);
  });

  it('filters tasks, syncs ADJUST_STOCK/UPDATE_TASK_STATUS, attaches task files, and deletes tasks', async () => {
    const inv = await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'SYNC-1',
        name: 'Safety Gloves',
        category: 'Safety',
        quantity: 40,
        minThreshold: 10,
        unitPrice: 99,
      });
    const itemId = inv.body.data.itemId;

    const taskRes = await agent
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        title: 'Inspect Gloves Stock',
        description: 'Count boxes in aisle 4',
        priority: 'HIGH',
        linkedItemId: itemId,
      });
    const taskId = taskRes.body.data.taskId;

    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadTaskFile = await agent
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${staffToken}`)
      .field('entityType', 'TASK')
      .field('entityId', taskId)
      .attach('file', pngBuf, { filename: 'photo.png', contentType: 'image/png' });
    expect(uploadTaskFile.status).toBe(201);

    const syncRes = await agent
      .post('/api/v1/tasks/sync')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        operations: [
          {
            offlineClientId: 'op-adj-1',
            type: 'ADJUST_STOCK',
            payload: { itemId, delta: -5 },
          },
          {
            offlineClientId: 'op-stat-1',
            type: 'UPDATE_TASK_STATUS',
            payload: { taskId, status: 'IN_PROGRESS' },
          },
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.syncedCount).toBe(2);

    const filteredTasks = await agent
      .get('/api/v1/tasks?search=Gloves&status=IN_PROGRESS&priority=HIGH')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(filteredTasks.status).toBe(200);
    expect(filteredTasks.body.items).toHaveLength(1);

    const delTask = await agent
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delTask.status).toBe(200);
  });

  it('lists payments, validates refund preconditions, marks notifications read, and streams SSE events', async () => {
    const order = await agent
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountInr: 750, description: 'Tape Roll Pack' });
    const paymentId = order.body.data.paymentId;

    const badRefund = await agent
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Not paid yet' });
    expect(badRefund.status).toBe(400);

    const payList = await agent
      .get('/api/v1/payments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(payList.status).toBe(200);
    expect(payList.body.data).toHaveLength(1);

    // Trigger notification via low-stock item
    await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'NOTIF-1',
        name: 'Low Item',
        category: 'Office',
        quantity: 2,
        minThreshold: 10,
        unitPrice: 50,
      });

    const notifs = await agent
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notifs.body.data.length).toBeGreaterThanOrEqual(1);
    const notifId = notifs.body.data[0].notifId;

    const markRead = await agent
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.isRead).toBe(true);

    // SSE stream unit check
    const req = new EventEmitter();
    req.user = { userId: 'u1', role: 'ADMIN' };
    const chunks = [];
    const res = {
      setHeader: jest.fn(),
      flushHeaders: jest.fn(),
      write: jest.fn((chunk) => chunks.push(chunk)),
    };
    eventsController.stream(req, res);
    realtimeBus.publish('LOW_STOCK_ALERT', { sku: 'NOTIF-1' });
    expect(chunks.some((c) => c.includes('LOW_STOCK_ALERT'))).toBe(true);
    req.emit('close');
  });

  it('strips API Gateway HTTP API stage prefix in Lambda handler', async () => {
    const event = {
      version: '2.0',
      routeKey: 'ANY /{proxy+}',
      rawPath: '/prod/health',
      rawQueryString: '',
      headers: { host: 'example.execute-api.ap-southeast-2.amazonaws.com' },
      requestContext: {
        http: { method: 'GET', path: '/prod/health', sourceIp: '127.0.0.1' },
        stage: 'prod',
      },
      isBase64Encoded: false,
    };
    const res = await lambdaHandler(event, {});
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.service).toBe('stockflow-api');
  });
});
