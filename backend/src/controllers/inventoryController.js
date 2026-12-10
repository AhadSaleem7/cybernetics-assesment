const inventoryService = require('../services/inventoryService');

const inventoryController = {
  list: async (req, res, next) => {
    try {
      const result = await inventoryService.listItems(req.validatedQuery);
      return res.status(200).json({ success: true, ...result });
    } catch (err) {
      return next(err);
    }
  },

  getOne: async (req, res, next) => {
    try {
      const data = await inventoryService.getItemById(req.params.itemId);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const data = await inventoryService.createItem(req.validatedBody, req.user);
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const data = await inventoryService.updateItem(
        req.params.itemId,
        req.validatedBody,
        req.user
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  adjustStock: async (req, res, next) => {
    try {
      const data = await inventoryService.adjustStock(
        req.params.itemId,
        req.validatedBody.delta,
        req.user
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  remove: async (req, res, next) => {
    try {
      const data = await inventoryService.deleteItem(req.params.itemId, req.user);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = inventoryController;
