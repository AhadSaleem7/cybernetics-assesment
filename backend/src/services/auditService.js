const { v4: uuidv4 } = require('uuid');
const auditDao = require('../dao/auditDao');

const auditService = {
  logAction: async ({ actor, action, entityType, entityId, before = null, after = null }) => {
    const entry = {
      auditId: uuidv4(),
      actorId: actor?.userId || 'SYSTEM',
      actorEmail: actor?.email || 'system@stockflow.local',
      actorRole: actor?.role || 'SYSTEM',
      action,
      entityType,
      entityId,
      before,
      after,
      timestamp: new Date().toISOString(),
    };
    return auditDao.recordLog(entry);
  },

  listRecentLogs: async ({ limit = 100 } = {}) => {
    return auditDao.listRecentLogs({ limit });
  },
};

module.exports = auditService;
