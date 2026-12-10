const inventoryDao = require('../dao/inventoryDao');
const taskDao = require('../dao/taskDao');
const paymentDao = require('../dao/paymentDao');
const auditService = require('./auditService');

function buildDailySeries(items, dateField, days = 7) {
  const countsByDay = {};
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    countsByDay[d.toISOString().slice(0, 10)] = 0;
  }

  for (const item of items) {
    const day = String(item[dateField] || '').slice(0, 10);
    if (Object.prototype.hasOwnProperty.call(countsByDay, day)) {
      countsByDay[day] += 1;
    }
  }

  return Object.entries(countsByDay).map(([date, count]) => ({ date, count }));
}

function countByStatus(items) {
  return items.reduce((acc, it) => {
    const key = it.status || 'UNKNOWN';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

const analyticsService = {
  getDashboardSummary: async () => {
    const [inventory, tasks, payments, recentAudits] = await Promise.all([
      inventoryDao.listAll(),
      taskDao.listAll(),
      paymentDao.listAll(),
      auditService.listRecentLogs({ limit: 50 }),
    ]);

    const inventoryByStatus = countByStatus(inventory);
    const tasksByStatus = countByStatus(tasks);
    const paymentsByStatus = countByStatus(payments);

    const totalRevenueInr = payments
      .filter((p) => p.status === 'PAID')
      .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);

    const dailyActivity = buildDailySeries(
      [...inventory, ...tasks, ...payments],
      'createdAt',
      7
    );

    return {
      totals: {
        inventoryCount: inventory.length,
        taskCount: tasks.length,
        paymentCount: payments.length,
        totalRevenueInr,
        lowStockCount:
          (inventoryByStatus.LOW_STOCK || 0) + (inventoryByStatus.OUT_OF_STOCK || 0),
      },
      statusBreakdown: {
        inventory: inventoryByStatus,
        tasks: tasksByStatus,
        payments: paymentsByStatus,
      },
      dailyActivity,
      recentAudits,
    };
  },
};

module.exports = analyticsService;
