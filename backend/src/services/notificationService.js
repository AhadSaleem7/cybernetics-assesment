const { v4: uuidv4 } = require('uuid');
const notificationDao = require('../dao/notificationDao');
const { emailDispatcher } = require('../config/awsClients');
const realtimeBus = require('../utils/realtimeBus');

const notificationService = {
  notifyUser: async ({
    userId,
    email,
    title,
    message,
    severity = 'INFO',
    sendEmail = true,
  }) => {
    const notif = {
      notifId: uuidv4(),
      userId,
      title,
      message,
      severity,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    await notificationDao.putNotification(notif);

    if (sendEmail && email) {
      await emailDispatcher.sendEmail({
        to: email,
        subject: `[StockFlow] ${title}`,
        text: message,
      });
    }

    realtimeBus.publish('NOTIFICATION', notif);
    return notif;
  },

  listForUser: async (userId, { limit = 50 } = {}) => {
    return notificationDao.listForUser(userId, { limit });
  },

  markAsRead: async (userId, sk) => {
    const items = await notificationDao.listForUser(userId, { limit: 100 });
    const target = items.find((n) => n.SK === sk || n.notifId === sk);
    if (!target) return null;
    const updated = { ...target, isRead: true };
    await notificationDao.putNotification(updated);
    return updated;
  },
};

module.exports = notificationService;
