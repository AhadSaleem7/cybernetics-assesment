const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { createRateLimiter } = require('./middlewares/rateLimiter');
const { blockInjectionPayloads } = require('./middlewares/securityValidator');
const { errorHandler } = require('./middlewares/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const taskRoutes = require('./routes/taskRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { notificationRouter, adminRouter, eventRouter } = require('./routes/systemRoutes');

function createApp(options = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (!options.disableRateLimit) {
    app.use('/api', createRateLimiter(options.rateLimit));
  }

  app.use(blockInjectionPayloads);

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'stockflow-api',
      health: '/health',
      apiBase: '/api/v1',
    });
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'stockflow-api',
      mode: env.USE_LOCAL_MOCK_AWS ? 'local-mock-aws' : 'aws-serverless',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/inventory', inventoryRoutes);
  app.use('/api/v1/tasks', taskRoutes);
  app.use('/api/v1/uploads', uploadRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/events', eventRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      code: 'ROUTE_NOT_FOUND',
      message: 'API route not found',
    });
  });

  app.use(errorHandler);
  return app;
}

module.exports = createApp;
