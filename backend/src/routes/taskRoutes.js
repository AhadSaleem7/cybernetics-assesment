const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/rbacMiddleware');
const { validateBody, validateQuery } = require('../middlewares/securityValidator');
const { ROLES } = require('../config/constants');
const {
  listQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  offlineSyncSchema,
} = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);

router.get('/', validateQuery(listQuerySchema), taskController.list);
router.post(
  '/',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(createTaskSchema),
  taskController.create
);
router.post(
  '/sync',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(offlineSyncSchema),
  taskController.syncOffline
);
router.patch(
  '/:taskId',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(updateTaskSchema),
  taskController.update
);
router.delete('/:taskId', requireRole(ROLES.ADMIN), taskController.remove);

module.exports = router;
