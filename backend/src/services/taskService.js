const { v4: uuidv4 } = require('uuid');
const { TASK_STATUS } = require('../config/constants');
const taskDao = require('../dao/taskDao');
const auditService = require('./auditService');
const notificationService = require('./notificationService');
const inventoryService = require('./inventoryService');
const realtimeBus = require('../utils/realtimeBus');
const { paginateRecords } = require('../utils/pagination');
const { NotFoundError } = require('../utils/errors');

const taskService = {
  listTasks: async ({ page = 1, limit = 20, search = '', status = '', priority = '' } = {}) => {
    let tasks = await taskDao.listAll();

    if (search) {
      const q = search.trim().toLowerCase();
      tasks = tasks.filter(
        (t) =>
          String(t.title || '').toLowerCase().includes(q) ||
          String(t.description || '').toLowerCase().includes(q) ||
          String(t.assignedTo || '').toLowerCase().includes(q)
      );
    }

    if (status) {
      tasks = tasks.filter((t) => t.status === status);
    }

    if (priority) {
      tasks = tasks.filter((t) => t.priority === priority);
    }

    return paginateRecords(tasks, { page, limit });
  },

  createTask: async (payload, actor) => {
    if (payload.offlineClientId) {
      const existingAll = await taskDao.listAll();
      const dup = existingAll.find((t) => t.offlineClientId === payload.offlineClientId);
      if (dup) return dup;
    }

    const now = new Date().toISOString();
    const task = {
      taskId: uuidv4(),
      title: payload.title.trim(),
      description: (payload.description || '').trim(),
      status: payload.status || TASK_STATUS.PENDING,
      priority: payload.priority || 'MEDIUM',
      assignedTo: payload.assignedTo || actor.email,
      linkedItemId: payload.linkedItemId || null,
      attachmentKey: payload.attachmentKey || null,
      offlineClientId: payload.offlineClientId || null,
      createdBy: actor.email,
      createdAt: now,
      updatedAt: now,
    };

    await taskDao.putTask(task);

    await auditService.logAction({
      actor,
      action: 'TASK_CREATED',
      entityType: 'TASK',
      entityId: task.taskId,
      after: task,
    });

    realtimeBus.publish('TASK_UPDATED', { action: 'CREATED', task });
    return task;
  },

  updateTask: async (taskId, updates, actor) => {
    const existing = await taskDao.findById(taskId);
    if (!existing) throw new NotFoundError('Task not found');

    const updated = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    await taskDao.putTask(updated);

    await auditService.logAction({
      actor,
      action: 'TASK_UPDATED',
      entityType: 'TASK',
      entityId: taskId,
      before: existing,
      after: updated,
    });

    realtimeBus.publish('TASK_UPDATED', { action: 'UPDATED', task: updated });

    if (updates.status && updates.status !== existing.status) {
      await notificationService.notifyUser({
        userId: actor.userId,
        email: actor.email,
        title: `Task Status Updated: ${updated.title}`,
        message: `Task "${updated.title}" moved from ${existing.status} to ${updated.status}.`,
        severity: 'INFO',
        sendEmail: true,
      });
    }

    return updated;
  },

  deleteTask: async (taskId, actor) => {
    const existing = await taskDao.findById(taskId);
    if (!existing) throw new NotFoundError('Task not found');

    await taskDao.deleteById(taskId);

    await auditService.logAction({
      actor,
      action: 'TASK_DELETED',
      entityType: 'TASK',
      entityId: taskId,
      before: existing,
    });

    realtimeBus.publish('TASK_UPDATED', { action: 'DELETED', taskId });
    return { deleted: true, taskId };
  },

  syncOfflineQueue: async (operations, actor) => {
    const results = [];
    for (const op of operations) {
      if (op.type === 'CREATE_TASK') {
        const task = await taskService.createTask(
          { ...op.payload, offlineClientId: op.offlineClientId },
          actor
        );
        results.push({ offlineClientId: op.offlineClientId, status: 'SYNCED', entity: task });
      } else if (op.type === 'CREATE_INVENTORY') {
        const item = await inventoryService.createItem(
          { ...op.payload, offlineClientId: op.offlineClientId },
          actor
        );
        results.push({ offlineClientId: op.offlineClientId, status: 'SYNCED', entity: item });
      } else if (op.type === 'ADJUST_STOCK') {
        const item = await inventoryService.adjustStock(
          op.payload.itemId,
          op.payload.delta,
          actor
        );
        results.push({ offlineClientId: op.offlineClientId, status: 'SYNCED', entity: item });
      } else if (op.type === 'UPDATE_TASK_STATUS') {
        const task = await taskService.updateTask(
          op.payload.taskId,
          { status: op.payload.status },
          actor
        );
        results.push({ offlineClientId: op.offlineClientId, status: 'SYNCED', entity: task });
      }
    }
    return { syncedCount: results.length, results };
  },
};

module.exports = taskService;
