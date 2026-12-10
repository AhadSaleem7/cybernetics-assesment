const analyticsService = require('../services/analyticsService');
const auditService = require('../services/auditService');

const adminController = {
  dashboard: async (_req, res, next) => {
    try {
      const data = await analyticsService.getDashboardSummary();
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },

  auditLogs: async (req, res, next) => {
    try {
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
      const data = await auditService.listRecentLogs({ limit });
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = adminController;
