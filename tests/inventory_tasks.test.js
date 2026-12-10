const { v4: uuidv4 } = require('uuid');
const inventoryDao = require('../backend/src/dao/inventoryDao');
const { localStore, createTestServer, createVerifiedUserAndLogin } = require('./helpers/testClient');

describe('Inventory & Tasks CRUD, 1000+ Pagination, Low-Stock Alerts & Offline Sync', () => {
  let agent;
  let adminToken;
  let staffToken;

  beforeEach(async () => {
    localStore.reset();
    ({ agent } = createTestServer());
    ({ token: adminToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Admin',
      email: 'admin@inv.dev',
      role: 'ADMIN',
    }));
    ({ token: staffToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Staff',
      email: 'staff@inv.dev',
      role: 'STAFF',
    }));
  });

  it('paginates, searches, and filters over 1,050 inventory records', async () => {
    const bulk = [];
    const now = Date.now();
    for (let i = 1; i <= 1050; i++) {
      const status = i % 10 === 0 ? 'LOW_STOCK' : 'IN_STOCK';
      bulk.push({
        itemId: uuidv4(),
        sku: `BULK-${String(i).padStart(4, '0')}`,
        name: i === 555 ? 'Quantum Barcode Scanner' : `Warehouse Item ${i}`,
        category: i % 2 === 0 ? 'Electronics' : 'Hardware',
        quantity: status === 'LOW_STOCK' ? 4 : 50,
        minThreshold: 10,
        unitPrice: 250,
        status,
        createdAt: new Date(now - i * 1000).toISOString(),
        updatedAt: new Date(now - i * 1000).toISOString(),
      });
    }
    await inventoryDao.batchInsert(bulk);

    const page1 = await agent
      .get('/api/v1/inventory?page=1&limit=25')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.items).toHaveLength(25);
    expect(page1.body.pagination.total).toBe(1050);
    expect(page1.body.pagination.totalPages).toBe(42);

    const searchRes = await agent
      .get('/api/v1/inventory?search=Quantum')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].sku).toBe('BULK-0555');

    const filterRes = await agent
      .get('/api/v1/inventory?status=LOW_STOCK&category=Electronics')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.pagination.total).toBe(105);
  });

  it('triggers low-stock notification + audit log when stock drops below threshold', async () => {
    const created = await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'SF-LOW-1',
        name: 'Thermal Labels',
        category: 'Packaging',
        quantity: 20,
        minThreshold: 10,
        unitPrice: 120,
      });
    expect(created.status).toBe(201);
    const itemId = created.body.data.itemId;

    const adjusted = await agent
      .patch(`/api/v1/inventory/${itemId}/adjust`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ delta: -15 });
    expect(adjusted.status).toBe(200);
    expect(adjusted.body.data.quantity).toBe(5);
    expect(adjusted.body.data.status).toBe('LOW_STOCK');

    const notifs = await agent
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.data.some((n) => n.severity === 'WARNING')).toBe(true);
    expect(localStore.sentEmails.length).toBeGreaterThanOrEqual(1);

    const delDenied = await agent
      .delete(`/api/v1/inventory/${itemId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(delDenied.status).toBe(403);

    const delAllowed = await agent
      .delete(`/api/v1/inventory/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delAllowed.status).toBe(200);
  });

  it('handles Task CRUD and idempotent mobile offline sync batch', async () => {
    const syncPayload = {
      operations: [
        {
          offlineClientId: 'mobile-off-100',
          type: 'CREATE_TASK',
          payload: { title: 'Offline Shelf Audit', priority: 'HIGH' },
        },
        {
          offlineClientId: 'mobile-off-101',
          type: 'CREATE_INVENTORY',
          payload: {
            sku: 'OFF-99',
            name: 'Offline Scanner',
            category: 'Hardware',
            quantity: 30,
            minThreshold: 5,
            unitPrice: 499,
          },
        },
      ],
    };

    const sync1 = await agent
      .post('/api/v1/tasks/sync')
      .set('Authorization', `Bearer ${staffToken}`)
      .send(syncPayload);
    expect(sync1.status).toBe(200);
    expect(sync1.body.data.syncedCount).toBe(2);

    // Re-sync same offlineClientId -> idempotent deduplication
    const sync2 = await agent
      .post('/api/v1/tasks/sync')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ operations: [syncPayload.operations[0]] });
    expect(sync2.status).toBe(200);

    const tasks = await agent
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(tasks.status).toBe(200);
    expect(tasks.body.pagination.total).toBe(1);

    const taskId = tasks.body.items[0].taskId;
    const patchRes = await agent
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'COMPLETED' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('COMPLETED');
  });
});
