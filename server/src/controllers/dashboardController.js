const mongoose = require('mongoose');
const { Goal, Streak, Transaction, Milestone, UserMilestone } = require('../models');
const {
  ensureStarterMilestones,
  getTotalSaved,
  getSaverLevel,
  getIstDayKey,
} = require('../services/milestoneEngine');
const { serializeGoal, getUserAvgDailySaved } = require('./goalController');
const { serializeTransaction } = require('./savingsController');

function getIstDayStartUtc(now = new Date()) {
  const istDay = getIstDayKey(now);
  return new Date(`${istDay}T00:00:00.000+05:30`);
}

async function getDashboard(req, res, next) {
  try {
    const userId = req.user.id;
    const objectUserId = new mongoose.Types.ObjectId(userId);
    const istDayStart = getIstDayStartUtc();

    const [
      totalSaved,
      todayAgg,
      streakDoc,
      goals,
      recentTransactions,
      unlockedCount,
      avgDailySaved,
    ] = await Promise.all([
      getTotalSaved(userId),
      Transaction.aggregate([
        {
          $match: {
            userId: objectUserId,
            status: 'completed',
            type: { $in: ['deposit', 'roundup'] },
            createdAt: { $gte: istDayStart },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Streak.findOne({ userId }).lean(),
      Goal.find({ userId }).sort({ createdAt: -1 }),
      Transaction.find({ userId })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('goalId', 'title'),
      UserMilestone.countDocuments({ userId }),
      getUserAvgDailySaved(userId),
    ]);

    const serializedGoals = goals.map((g) => serializeGoal(g, avgDailySaved));
    const todaySaved = todayAgg[0]?.total || 0;

    res.json({
      totalSaved,
      todaySaved,
      level: getSaverLevel(totalSaved, unlockedCount),
      streak: {
        currentStreak: streakDoc?.currentStreak || 0,
        longestStreak: streakDoc?.longestStreak || 0,
        lastSavedDate: streakDoc?.lastSavedDate || null,
        freezeCount: streakDoc?.freezeCount || 0,
      },
      goals: serializedGoals,
      recentTransactions: recentTransactions.map(serializeTransaction),
      unlockedMilestonesCount: unlockedCount,
    });
  } catch (err) {
    next(err);
  }
}

async function getMilestones(req, res, next) {
  try {
    await ensureStarterMilestones();

    const [allMilestones, userMilestones, totalSaved] = await Promise.all([
      Milestone.find({ isActive: { $ne: false } }).sort({ createdAt: 1 }).lean(),
      UserMilestone.find({ userId: req.user.id }).lean(),
      getTotalSaved(req.user.id),
    ]);

    const unlockedByCode = new Map(userMilestones.map((um) => [um.code, um]));

    const milestones = allMilestones.map((m) => {
      const unlocked = unlockedByCode.get(m.code);
      return {
        id: m._id.toString(),
        code: m.code,
        title: m.title,
        description: m.description,
        badge: m.badge || '🏆',
        rewardType: m.rewardType,
        freezeTokens: m.freezeTokens || 0,
        achieved: Boolean(unlocked),
        achievedAt: unlocked?.achievedAt || null,
      };
    });

    res.json({
      milestones,
      level: getSaverLevel(totalSaved, userMilestones.length),
    });
  } catch (err) {
    next(err);
  }
}

async function getStreak(req, res, next) {
  try {
    const streakDoc = await Streak.findOne({ userId: req.user.id }).lean();
    res.json({
      streak: {
        currentStreak: streakDoc?.currentStreak || 0,
        longestStreak: streakDoc?.longestStreak || 0,
        lastSavedDate: streakDoc?.lastSavedDate || null,
        freezeCount: streakDoc?.freezeCount || 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard, getMilestones, getStreak };
