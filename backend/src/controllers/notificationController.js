const notificationService = require('../services/notificationService');

const notificationController = {
  list: async (req, res, next) => {
    try {
      const data = await notificationService.listForUser(req.user.userId);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  markRead: async (req, res, next) => {
    try {
      const data = await notificationService.markAsRead(req.user.userId, req.params.notifId);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = notificationController;
