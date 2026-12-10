const fs = require('fs');
const path = require('path');

function buildRequest(name, method, urlPath, { body = null, query = [], formData = null, auth = true } = {}) {
  const cleanPath = urlPath.replace(/^\//, '').split('/');
  const item = {
    name,
    request: {
      method,
      header: auth
        ? [{ key: 'Authorization', value: 'Bearer {{token}}', type: 'text' }]
        : [],
      url: {
        raw: `{{baseUrl}}/${cleanPath.join('/')}${query.length ? '?' + query.map((q) => `${q.key}=${q.value}`).join('&') : ''}`,
        host: ['{{baseUrl}}'],
        path: cleanPath,
        ...(query.length ? { query } : {}),
      },
    },
  };

  if (body) {
    item.request.header.push({ key: 'Content-Type', value: 'application/json', type: 'text' });
    item.request.body = {
      mode: 'raw',
      raw: JSON.stringify(body, null, 2),
    };
  }

  if (formData) {
    item.request.body = {
      mode: 'formdata',
      formdata: formData,
    };
  }

  return item;
}

function generatePostmanCollection() {
  const collection = {
    info: {
      name: 'StockFlow Serverless API Collection',
      _postman_id: 'stockflow-api-v1-collection',
      description: 'Complete Postman collection for StockFlow (AWS Lambda + API Gateway + DynamoDB + S3 + Cognito Email OTP + Razorpay Test)',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: [
      { key: 'baseUrl', value: 'http://localhost:5001/api/v1' },
      { key: 'token', value: '' },
      { key: 'itemId', value: '' },
      { key: 'taskId', value: '' },
      { key: 'paymentId', value: '' },
      { key: 's3Key', value: '' },
    ],
    item: [
      {
        name: '0. Health',
        item: [
          {
            name: 'Health Check',
            request: {
              method: 'GET',
              url: { raw: 'http://localhost:5001/health', host: ['http://localhost:5001'], path: ['health'] },
            },
          },
        ],
      },
      {
        name: '1. Auth (Cognito Email + OTP)',
        item: [
          buildRequest('Register User (Sends Email OTP)', 'POST', 'auth/register', {
            auth: false,
            body: { name: 'Jane Staff', email: 'jane@stockflow.dev', password: 'Password@123', role: 'STAFF' },
          }),
          buildRequest('Verify Registration OTP', 'POST', 'auth/verify-registration-otp', {
            auth: false,
            body: { email: 'jane@stockflow.dev', otp: '123456' },
          }),
          buildRequest('Request Login OTP', 'POST', 'auth/login-otp', {
            auth: false,
            body: { email: 'admin@stockflow.dev', password: 'Password@123' },
          }),
          buildRequest('Verify Login OTP (Get JWT)', 'POST', 'auth/verify-login-otp', {
            auth: false,
            body: { email: 'admin@stockflow.dev', otp: '123456', session: 'local-session' },
          }),
          buildRequest('Get Current User Profile', 'GET', 'auth/me'),
        ],
      },
      {
        name: '2. Inventory (1000+ Records Pagination & Filter)',
        item: [
          buildRequest('List Inventory (Paginated + Search + Filter)', 'GET', 'inventory', {
            query: [
              { key: 'page', value: '1' },
              { key: 'limit', value: '20' },
              { key: 'search', value: 'Electronics' },
              { key: 'status', value: 'LOW_STOCK' },
            ],
          }),
          buildRequest('Get Single Inventory Item', 'GET', 'inventory/{{itemId}}'),
          buildRequest('Create Inventory Item', 'POST', 'inventory', {
            body: { sku: 'SF-9001', name: 'Thermal Barcode Printer', category: 'Hardware', quantity: 12, minThreshold: 15, unitPrice: 3499 },
          }),
          buildRequest('Update Inventory Item', 'PUT', 'inventory/{{itemId}}', {
            body: { quantity: 40, minThreshold: 10 },
          }),
          buildRequest('Adjust Stock Quantity', 'PATCH', 'inventory/{{itemId}}/adjust', {
            body: { delta: -5 },
          }),
          buildRequest('Delete Inventory Item (Admin Only)', 'DELETE', 'inventory/{{itemId}}'),
        ],
      },
      {
        name: '3. Tasks & Offline Sync',
        item: [
          buildRequest('List Tasks', 'GET', 'tasks', {
            query: [{ key: 'page', value: '1' }, { key: 'limit', value: '20' }],
          }),
          buildRequest('Create Task', 'POST', 'tasks', {
            body: { title: 'Inspect Pallet B2', description: 'Verify seal and shelf count', priority: 'HIGH' },
          }),
          buildRequest('Update Task Status', 'PATCH', 'tasks/{{taskId}}', {
            body: { status: 'COMPLETED' },
          }),
          buildRequest('Sync Offline Queue Batch', 'POST', 'tasks/sync', {
            body: {
              operations: [
                {
                  offlineClientId: 'offline-uuid-001',
                  type: 'CREATE_TASK',
                  payload: { title: 'Offline Mobile Stock Check', priority: 'MEDIUM' },
                },
              ],
            },
          }),
          buildRequest('Delete Task (Admin Only)', 'DELETE', 'tasks/{{taskId}}'),
        ],
      },
      {
        name: '4. Private S3 File Uploads (Max 5MB PDF/JPG/PNG)',
        item: [
          buildRequest('Upload Attachment (Multer -> Private S3)', 'POST', 'uploads', {
            formData: [
              { key: 'file', type: 'file', src: '' },
              { key: 'entityType', value: 'INVENTORY', type: 'text' },
              { key: 'entityId', value: '{{itemId}}', type: 'text' },
            ],
          }),
          buildRequest('Get Pre-signed Download URL', 'GET', 'uploads/presigned', {
            query: [{ key: 'key', value: '{{s3Key}}' }],
          }),
        ],
      },
      {
        name: '5. Payments (Razorpay Test: Success / Failure / Refund)',
        item: [
          buildRequest('List Payments', 'GET', 'payments'),
          buildRequest('Create Razorpay Test Order', 'POST', 'payments/orders', {
            body: { amountInr: 2500, description: 'Supplier Restock Order #501' },
          }),
          buildRequest('Verify / Simulate Payment Success', 'POST', 'payments/verify', {
            body: { paymentId: '{{paymentId}}', simulateOutcome: 'SUCCESS' },
          }),
          buildRequest('Simulate Payment Failure', 'POST', 'payments/verify', {
            body: { paymentId: '{{paymentId}}', simulateOutcome: 'FAILURE', failureReason: 'Card declined' },
          }),
          buildRequest('Refund Paid Order (Admin Only)', 'POST', 'payments/{{paymentId}}/refund', {
            body: { reason: 'Damaged shipment' },
          }),
        ],
      },
      {
        name: '6. Notifications & Real-time Events',
        item: [
          buildRequest('List User Notifications', 'GET', 'notifications'),
          buildRequest('Mark Notification Read', 'PATCH', 'notifications/{{notifId}}/read'),
          buildRequest('SSE Real-Time Event Stream', 'GET', 'events/stream'),
        ],
      },
      {
        name: '7. Admin Dashboard & Audit Logs (Admin RBAC Only)',
        item: [
          buildRequest('Admin Dashboard Analytics (Charts)', 'GET', 'admin/dashboard'),
          buildRequest('DynamoDB Audit Logs', 'GET', 'admin/audit-logs', {
            query: [{ key: 'limit', value: '50' }],
          }),
        ],
      },
    ],
  };

  const outDir = path.resolve(__dirname, '../../../postman');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'StockFlow_API.postman_collection.json');
  fs.writeFileSync(outPath, JSON.stringify(collection, null, 2), 'utf8');
  console.log(`Generated Postman collection at ${outPath}`);
}

if (require.main === module) {
  generatePostmanCollection();
}

module.exports = generatePostmanCollection;
