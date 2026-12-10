const crypto = require('crypto');
const { localStore, createTestServer, createVerifiedUserAndLogin } = require('./helpers/testClient');

describe('Private S3 File Uploads (Multer 5MB PDF/JPG/PNG) & Razorpay Payments', () => {
  let agent;
  let adminToken;
  let staffToken;

  beforeEach(async () => {
    localStore.reset();
    ({ agent } = createTestServer());
    ({ token: adminToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Admin',
      email: 'admin@pay.dev',
      role: 'ADMIN',
    }));
    ({ token: staffToken } = await createVerifiedUserAndLogin(agent, {
      name: 'Staff',
      email: 'staff@pay.dev',
      role: 'STAFF',
    }));
  });

  it('uploads PDF/PNG to private S3 via Multer, stores S3 key in DB, and serves pre-signed URL', async () => {
    const itemRes = await agent
      .post('/api/v1/inventory')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        sku: 'INV-DOC-1',
        name: 'Server Rack',
        category: 'Hardware',
        quantity: 20,
        minThreshold: 5,
        unitPrice: 12000,
      });
    const itemId = itemRes.body.data.itemId;

    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
    const uploadRes = await agent
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${staffToken}`)
      .field('entityType', 'INVENTORY')
      .field('entityId', itemId)
      .attach('file', pdfBuffer, { filename: 'invoice.pdf', contentType: 'application/pdf' });

    expect(uploadRes.status).toBe(201);
    const s3Key = uploadRes.body.data.s3Key;
    expect(s3Key).toMatch(/^uploads\/inventory\/.*\.pdf$/);

    const updatedItem = await agent
      .get(`/api/v1/inventory/${itemId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(updatedItem.body.data.attachmentKey).toBe(s3Key);

    const presignRes = await agent
      .get(`/api/v1/uploads/presigned?key=${encodeURIComponent(s3Key)}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(presignRes.status).toBe(200);
    expect(presignRes.body.data.url).toContain(encodeURIComponent(s3Key));

    const downloadRes = await agent
      .get(presignRes.body.data.url)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(downloadRes.status).toBe(200);
  });

  it('rejects disallowed MIME types (.exe) and files exceeding 5 MB', async () => {
    const exeRes = await agent
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${staffToken}`)
      .attach('file', Buffer.from('MZ90'), {
        filename: 'malware.exe',
        contentType: 'application/x-msdownload',
      });
    expect(exeRes.status).toBe(400);

    const bigBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 0x25);
    const bigRes = await agent
      .post('/api/v1/uploads')
      .set('Authorization', `Bearer ${staffToken}`)
      .attach('file', bigBuffer, {
        filename: 'oversized.pdf',
        contentType: 'application/pdf',
      });
    expect(bigRes.status).toBe(400);
    expect(bigRes.body.message).toMatch(/5 MB/);
  });

  it('supports Razorpay test payment success, HMAC signature verification, failure, and admin refund', async () => {
    const order1 = await agent
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ amountInr: 1500, description: 'Restock Cable Bundle' });
    expect(order1.status).toBe(201);
    const { paymentId, razorpayOrderId } = order1.body.data;

    const rzpPaymentId = 'pay_test_hmac_001';
    const signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const paidRes = await agent
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ paymentId, razorpayPaymentId: rzpPaymentId, razorpaySignature: signature });
    expect(paidRes.status).toBe(200);
    expect(paidRes.body.data.status).toBe('PAID');

    // Staff cannot issue refunds
    const staffRefund = await agent
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reason: 'Test' });
    expect(staffRefund.status).toBe(403);

    // Admin issues refund
    const adminRefund = await agent
      .post(`/api/v1/payments/${paymentId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Defective items' });
    expect(adminRefund.status).toBe(200);
    expect(adminRefund.body.data.status).toBe('REFUNDED');
    expect(adminRefund.body.data.refundId).toMatch(/^rfnd_/);

    // Failure flow
    const order2 = await agent
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ amountInr: 900, description: 'Failed Test Order' });

    const failRes = await agent
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        paymentId: order2.body.data.paymentId,
        simulateOutcome: 'FAILURE',
        failureReason: 'UPI declined in Razorpay sandbox',
      });
    expect(failRes.status).toBe(200);
    expect(failRes.body.data.status).toBe('FAILED');
  });
});
