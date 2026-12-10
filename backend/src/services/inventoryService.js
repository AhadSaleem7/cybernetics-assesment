const { v4: uuidv4 } = require('uuid');
const { INVENTORY_STATUS } = require('../config/constants');
const inventoryDao = require('../dao/inventoryDao');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const realtimeBus = require('../utils/realtimeBus');
const { paginateRecords } = require('../utils/pagination');
const { NotFoundError, BadRequestError } = require('../utils/errors');

function computeInventoryStatus(quantity, minThreshold) {
  if (quantity <= 0) return INVENTORY_STATUS.OUT_OF_STOCK;
  if (quantity <= minThreshold) return INVENTORY_STATUS.LOW_STOCK;
  return INVENTORY_STATUS.IN_STOCK;
}

const inventoryService = {
  listItems: async ({ page = 1, limit = 20, search = '', status = '', category = '' } = {}) => {
    let items = await inventoryDao.listAll();

    if (search) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (it) =>
          String(it.name || '').toLowerCase().includes(q) ||
          String(it.sku || '').toLowerCase().includes(q) ||
          String(it.category || '').toLowerCase().includes(q)
      );
    }

    if (status) {
      items = items.filter((it) => it.status === status);
    }

    if (category) {
      items = items.filter(
        (it) => String(it.category || '').toLowerCase() === category.trim().toLowerCase()
      );
    }

    return paginateRecords(items, { page, limit });
  },

  getItemById: async (itemId) => {
    const item = await inventoryDao.findById(itemId);
    if (!item) throw new NotFoundError('Inventory item not found');
    return item;
  },

  createItem: async (payload, actor) => {
    const now = new Date().toISOString();
    const status = computeInventoryStatus(payload.quantity, payload.minThreshold);
    const item = {
      itemId: uuidv4(),
      sku: payload.sku.trim().toUpperCase(),
      name: payload.name.trim(),
      category: payload.category.trim(),
      quantity: payload.quantity,
      minThreshold: payload.minThreshold,
      unitPrice: payload.unitPrice,
      status,
      attachmentKey: payload.attachmentKey || null,
      offlineClientId: payload.offlineClientId || null,
      updatedBy: actor.email,
      createdAt: now,
      updatedAt: now,
    };

    await inventoryDao.putItem(item);

    await auditService.logAction({
      actor,
      action: 'INVENTORY_CREATED',
      entityType: 'INVENTORY',
      entityId: item.itemId,
      after: item,
    });

    realtimeBus.publish('INVENTORY_UPDATED', { action: 'CREATED', item });

    if (status !== INVENTORY_STATUS.IN_STOCK) {
      await inventoryService._triggerLowStockAlert(item, actor);
    }

    return item;
  },

  updateItem: async (itemId, updates, actor) => {
    const existing = await inventoryDao.findById(itemId);
    if (!existing) throw new NotFoundError('Inventory item not found');

    const quantity = updates.quantity !== undefined ? updates.quantity : existing.quantity;
    const minThreshold =
      updates.minThreshold !== undefined ? updates.minThreshold : existing.minThreshold;
    const status = computeInventoryStatus(quantity, minThreshold);

    const updated = {
      ...existing,
      ...updates,
      quantity,
      minThreshold,
      status,
      updatedBy: actor.email,
      updatedAt: new Date().toISOString(),
    };

    await inventoryDao.putItem(updated);

    await auditService.logAction({
      actor,
      action: 'INVENTORY_UPDATED',
      entityType: 'INVENTORY',
      entityId: itemId,
      before: existing,
      after: updated,
    });

    realtimeBus.publish('INVENTORY_UPDATED', { action: 'UPDATED', item: updated });

    if (status !== INVENTORY_STATUS.IN_STOCK && status !== existing.status) {
      await inventoryService._triggerLowStockAlert(updated, actor);
    }

    return updated;
  },

  adjustStock: async (itemId, delta, actor) => {
    const existing = await inventoryDao.findById(itemId);
    if (!existing) throw new NotFoundError('Inventory item not found');

    const nextQty = existing.quantity + delta;
    if (nextQty < 0) {
      throw new BadRequestError('Stock quantity cannot become negative');
    }

    return inventoryService.updateItem(itemId, { quantity: nextQty }, actor);
  },

  deleteItem: async (itemId, actor) => {
    const existing = await inventoryDao.findById(itemId);
    if (!existing) throw new NotFoundError('Inventory item not found');

    await inventoryDao.deleteById(itemId);

    await auditService.logAction({
      actor,
      action: 'INVENTORY_DELETED',
      entityType: 'INVENTORY',
      entityId: itemId,
      before: existing,
    });

    realtimeBus.publish('INVENTORY_UPDATED', { action: 'DELETED', itemId });
    return { deleted: true, itemId };
  },

  _triggerLowStockAlert: async (item, actor) => {
    const severity = item.status === INVENTORY_STATUS.OUT_OF_STOCK ? 'CRITICAL' : 'WARNING';
    const title = `${item.status === INVENTORY_STATUS.OUT_OF_STOCK ? 'Out of Stock' : 'Low Stock'} Alert: ${item.name}`;
    const message = `SKU ${item.sku} (${item.name}) has ${item.quantity} units remaining (threshold: ${item.minThreshold}).`;

    realtimeBus.publish('LOW_STOCK_ALERT', { item, severity, title, message });

    await notificationService.notifyUser({
      userId: actor.userId,
      email: actor.email,
      title,
      message,
      severity,
      sendEmail: true,
    });
  },
};

module.exports = inventoryService;
