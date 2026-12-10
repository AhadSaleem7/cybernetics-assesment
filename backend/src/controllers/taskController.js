const taskService = require('../services/taskService');

const taskController = {
  list: async (req, res, next) => {
    try {
      const result = await taskService.listTasks(req.validatedQuery);
      return res.status(200).json({ success: true, ...result });
    } catch (err) {
      return next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const data = await taskService.createTask(req.validatedBody, req.user);
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const data = await taskService.updateTask(req.params.taskId, req.validatedBody, req.user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  remove: async (req, res, next) => {
    try {
      const data = await taskService.deleteTask(req.params.taskId, req.user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  syncOffline: async (req, res, next) => {
    try {
      const data = await taskService.syncOfflineQueue(req.validatedBody.operations, req.user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = taskController;
