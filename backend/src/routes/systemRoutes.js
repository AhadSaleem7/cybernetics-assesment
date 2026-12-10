const express = require('express');
const notificationController = require('../controllers/notificationController');
const adminController = require('../controllers/adminController');
const eventsController = require('../controllers/eventsController');
const { authenticate } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/rbacMiddleware');
const { ROLES } = require('../config/constants');

const notificationRouter = express.Router();
notificationRouter.use(authenticate);
notificationRouter.get('/', notificationController.list);
notificationRouter.patch('/:notifId/read', notificationController.markRead);

const adminRouter = express.Router();
adminRouter.use(authenticate, requireRole(ROLES.ADMIN));
adminRouter.get('/dashboard', adminController.dashboard);
adminRouter.get('/audit-logs', adminController.auditLogs);

const eventRouter = express.Router();
eventRouter.get('/stream', authenticate, eventsController.stream);

module.exports = {
  notificationRouter,
  adminRouter,
  eventRouter,
};
