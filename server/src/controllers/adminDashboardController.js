const { User, Goal, Transaction, Streak } = require('../models');
const { getIstDayKey } = require('../services/milestoneEngine');

function getIstDayStartUtc(now = new Date()) {
  const istDay = getIstDayKey(now);
  return new Date(`${istDay}T00:00:00.000+05:30`);
}

async function getAdminDashboard(_req, res, next) {
  try {
    const istTodayStart = getIstDayStartUtc();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      todaySignups,
      activeStatusUsers,
      recentSaversAgg,
      totalSavedAgg,
      activeStreaks,
      failedTransactions,
      topGoals,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ createdAt: { $gte: istTodayStart } }),
      User.countDocuments({ status: 'active' }),
      Transaction.distinct('userId', {
        status: 'completed',
        createdAt: { $gte: sevenDaysAgo },
      }),
      Transaction.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: null,
            total: {
              $sum: {
                $cond: [
                  { $eq: ['$type', 'withdraw'] },
                  { $multiply: ['$amount', -1] },
                  '$amount',
                ],
              },
            },
          },
        },
      ]),
      Streak.countDocuments({ currentStreak: { $gt: 0 } }),
      Transaction.countDocuments({ status: 'failed' }),
      Goal.find({})
        .sort({ savedAmount: -1 })
        .limit(5)
        .populate('userId', 'name phone')
        .lean(),
    ]);

    res.json({
      kpis: {
        totalUsers,
        todaySignups,
        activeUsers: activeStatusUsers,
        activeSavers7d: recentSaversAgg.length,
        totalSaved: Math.max(0, totalSavedAgg[0]?.total || 0),
        activeStreaks,
        failedTransactions,
      },
      topGoals: topGoals.map((g) => ({
        id: g._id.toString(),
        title: g.title,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        status: g.status,
        userName: g.userId?.name || g.userId?.phone || 'User',
      })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAdminDashboard };
