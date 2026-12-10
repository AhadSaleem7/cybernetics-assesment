const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { authenticate } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/rbacMiddleware');
const { validateBody, validateQuery } = require('../middlewares/securityValidator');
const { ROLES } = require('../config/constants');
const {
  listQuerySchema,
  createInventorySchema,
  updateInventorySchema,
  adjustStockSchema,
} = require('../validators/schemas');

const router = express.Router();

router.use(authenticate);

router.get('/', validateQuery(listQuerySchema), inventoryController.list);
router.get('/:itemId', inventoryController.getOne);
router.post(
  '/',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(createInventorySchema),
  inventoryController.create
);
router.put(
  '/:itemId',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(updateInventorySchema),
  inventoryController.update
);
router.patch(
  '/:itemId/adjust',
  requireRole(ROLES.ADMIN, ROLES.STAFF),
  validateBody(adjustStockSchema),
  inventoryController.adjustStock
);
router.delete('/:itemId', requireRole(ROLES.ADMIN), inventoryController.remove);

module.exports = router;
