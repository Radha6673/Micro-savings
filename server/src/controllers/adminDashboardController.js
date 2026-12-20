const {
  User,
  Goal,
  Transaction,
  Streak,
  Holding,
  AnalyticsEvent,
} = require('../models');
const { getIstDayKey } = require('../services/milestoneEngine');
const { recordAuditLog } = require('../services/auditService');

function getIstDayStartUtc(now = new Date()) {
  const istDay = getIstDayKey(now);
  return new Date(`${istDay}T00:00:00.000+05:30`);
}

function getIstDateSequence(days) {
  const list = [];
  const todayIst = getIstDayKey(new Date());
  const [y, m, d] = todayIst.split('-').map(Number);
  const baseUtc = new Date(Date.UTC(y, m - 1, d));

  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(baseUtc.getTime() - i * 24 * 60 * 60 * 1000);
    list.push(dt.toISOString().slice(0, 10));
  }
  return list;
}

async function buildAnalyticsReport(days = 30) {
  const cleanDays = Math.min(90, Math.max(1, Number(days) || 30));
  const dateKeys = getIstDateSequence(cleanDays);
  const rangeStart = new Date(`${dateKeys[0]}T00:00:00.000+05:30`);

  const [
    signupsByDayAgg,
    txByDayAgg,
    totalUsers,
    goalUsers,
    saverUsers,
    kycVerifiedCount,
    holdingUsers,
    eventCountsAgg,
    platformAgg,
    languageAgg,
  ] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: rangeStart } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    Transaction.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: rangeStart } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          depositVolume: {
            $sum: {
              $cond: [
                { $in: ['$type', ['deposit', 'roundup', 'gold_buy']] },
                '$amount',
                0,
              ],
            },
          },
          withdrawVolume: {
            $sum: { $cond: [{ $eq: ['$type', 'withdraw'] }, '$amount', 0] },
          },
          depositCount: {
            $sum: {
              $cond: [
                { $in: ['$type', ['deposit', 'roundup', 'gold_buy']] },
                1,
                0,
              ],
            },
          },
          activeSaverIds: {
            $addToSet: {
              $cond: [
                { $in: ['$type', ['deposit', 'roundup', 'gold_buy']] },
                '$userId',
                '$$REMOVE',
              ],
            },
          },
        },
      },
    ]),
    User.countDocuments({}),
    Goal.distinct('userId'),
    Transaction.distinct('userId', {
      status: 'completed',
      type: { $in: ['deposit', 'roundup', 'gold_buy'] },
    }),
    User.countDocuments({ kycStatus: 'verified' }),
    Holding.distinct('userId'),
    AnalyticsEvent.aggregate([
      { $match: { createdAt: { $gte: rangeStart } } },
      { $group: { _id: '$eventName', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]),
    AnalyticsEvent.aggregate([
      { $match: { createdAt: { $gte: rangeStart } } },
      { $group: { _id: '$platform', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    User.aggregate([
      { $group: { _id: { $ifNull: ['$language', 'en'] }, count: { $sum: 1 } } },
    ]),
  ]);

  const signupsMap = new Map(signupsByDayAgg.map((r) => [r._id, r.count]));
  const txMap = new Map(txByDayAgg.map((r) => [r._id, r]));

  const dailySeries = dateKeys.map((date) => {
    const tx = txMap.get(date);
    return {
      date,
      signups: signupsMap.get(date) || 0,
      activeSavers: tx?.activeSaverIds?.length || 0,
      depositCount: tx?.depositCount || 0,
      depositVolume: Math.round((tx?.depositVolume || 0) * 100) / 100,
      withdrawVolume: Math.round((tx?.withdrawVolume || 0) * 100) / 100,
    };
  });

  const periodSignups = dailySeries.reduce((sum, row) => sum + row.signups, 0);
  const periodDepositVolume =
    Math.round(
      dailySeries.reduce((sum, row) => sum + row.depositVolume, 0) * 100
    ) / 100;
  const peakDay = dailySeries.reduce(
    (best, row) => (row.signups > best.signups ? row : best),
    { date: dateKeys[dateKeys.length - 1], signups: 0 }
  );

  const pct = (part, whole) =>
    whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;

  return {
    days: cleanDays,
    summary: {
      totalUsers,
      periodSignups,
      avgDailySignups: Math.round((periodSignups / cleanDays) * 10) / 10,
      peakDay,
      periodDepositVolume,
      signupToSaveRate: pct(saverUsers.length, totalUsers),
      signupToGoalRate: pct(goalUsers.length, totalUsers),
    },
    conversionFunnel: [
      { stage: 'Registered Users', count: totalUsers, percent: totalUsers > 0 ? 100 : 0 },
      { stage: 'Created a Goal', count: goalUsers.length, percent: pct(goalUsers.length, totalUsers) },
      { stage: 'Completed First Save', count: saverUsers.length, percent: pct(saverUsers.length, totalUsers) },
      { stage: 'KYC Verified', count: kycVerifiedCount, percent: pct(kycVerifiedCount, totalUsers) },
      { stage: 'Invested in Holdings', count: holdingUsers.length, percent: pct(holdingUsers.length, totalUsers) },
    ],
    dailySeries,
    eventCounts: eventCountsAgg.map((e) => ({
      eventName: e._id,
      count: e.count,
    })),
    platformBreakdown: platformAgg.map((p) => ({
      platform: p._id || 'web',
      count: p.count,
    })),
    languageBreakdown: languageAgg.map((l) => ({
      language: l._id || 'en',
      count: l.count,
    })),
  };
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

async function getAnalyticsReports(req, res, next) {
  try {
    const days = Number(req.query.days || 30);
    const report = await buildAnalyticsReport(days);
    res.json(report);
  } catch (err) {
    next(err);
  }
}

async function exportDailyAcquisitionCsv(req, res, next) {
  try {
    const days = Number(req.query.days || 30);
    const report = await buildAnalyticsReport(days);

    const header =
      'Date (IST),New Signups,Active Savers,Deposit Count,Deposit Volume (INR),Withdraw Volume (INR)';
    const lines = report.dailySeries.map(
      (row) =>
        `"${row.date}",${row.signups},${row.activeSavers},${row.depositCount},${row.depositVolume},${row.withdrawVolume}`
    );
    const csv = [header, ...lines].join('\n');

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'REPORT_EXPORTED',
      targetType: 'analytics_report',
      targetId: `acquisition_${report.days}d`,
      details: { days: report.days, rows: report.dailySeries.length },
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="microsave-daily-acquisition-${report.days}d.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAdminDashboard,
  getAnalyticsReports,
  exportDailyAcquisitionCsv,
};
