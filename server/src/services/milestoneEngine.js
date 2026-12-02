const mongoose = require('mongoose');
const { Streak, Milestone, UserMilestone, Transaction, Goal } = require('../models');
const { sendNotification } = require('./notificationService');

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getIstDayKey(date = new Date()) {
  return IST_DATE_FORMATTER.format(date);
}

function getPreviousIstDayKey(date = new Date()) {
  const istDay = getIstDayKey(date);
  const [y, m, d] = istDay.split('-').map(Number);
  const utcMidnight = new Date(Date.UTC(y, m - 1, d));
  utcMidnight.setUTCDate(utcMidnight.getUTCDate() - 1);
  return utcMidnight.toISOString().slice(0, 10);
}

const STARTER_MILESTONES = [
  {
    code: 'FIRST_SAVE',
    title: 'First Step',
    description: 'Make your very first saving deposit.',
    badge: '🌱',
    rewardType: 'badge',
    rule: { type: 'total_saved', min: 1 },
  },
  {
    code: 'STREAK_3',
    title: '3-Day Spark',
    description: 'Save 3 days in a row.',
    badge: '🔥',
    rewardType: 'badge',
    rule: { type: 'streak', days: 3 },
  },
  {
    code: 'STREAK_7',
    title: 'Weekly Warrior',
    description: 'Save 7 days in a row.',
    badge: '⚡',
    rewardType: 'badge',
    rule: { type: 'streak', days: 7 },
  },
  {
    code: 'STREAK_30',
    title: 'Habit Master',
    description: 'Save 30 days in a row.',
    badge: '👑',
    rewardType: 'level',
    rule: { type: 'streak', days: 30 },
  },
  {
    code: 'SAVED_500',
    title: 'Half-K Saver',
    description: 'Reach ₹500 in total savings.',
    badge: '🪙',
    rewardType: 'badge',
    rule: { type: 'total_saved', min: 500 },
  },
  {
    code: 'SAVED_1000',
    title: 'Thousand Club',
    description: 'Reach ₹1,000 in total savings.',
    badge: '💎',
    rewardType: 'bonus',
    rule: { type: 'total_saved', min: 1000 },
  },
  {
    code: 'GOAL_50_PERCENT',
    title: 'Halfway There',
    description: 'Reach 50% of any savings goal.',
    badge: '🎯',
    rewardType: 'badge',
    rule: { type: 'goal_progress', percent: 50 },
  },
  {
    code: 'GOAL_COMPLETED',
    title: 'Goal Crusher',
    description: 'Complete your first savings goal.',
    badge: '🏆',
    rewardType: 'bonus',
    rule: { type: 'goal_completed', count: 1 },
  },
];

function evaluateMilestoneRule(rule, { streak, totalSaved, goals }) {
  if (!rule || typeof rule !== 'object') return false;

  switch (rule.type) {
    case 'total_saved':
      return totalSaved >= Number(rule.min || 0);
    case 'streak':
      return (streak?.currentStreak || 0) >= Number(rule.days || 0);
    case 'goal_progress': {
      const targetPct = Number(rule.percent || 50);
      return goals.some(
        (g) => g.targetAmount > 0 && (g.savedAmount / g.targetAmount) * 100 >= targetPct
      );
    }
    case 'goal_completed': {
      const minCompleted = Number(rule.count || 1);
      const completedCount = goals.filter(
        (g) =>
          g.status === 'completed' || (g.targetAmount > 0 && g.savedAmount >= g.targetAmount)
      ).length;
      return completedCount >= minCompleted;
    }
    default:
      return false;
  }
}

async function ensureStarterMilestones() {
  const ops = STARTER_MILESTONES.map((m) => ({
    updateOne: {
      filter: { code: m.code },
      update: {
        $setOnInsert: {
          code: m.code,
          title: m.title,
          description: m.description,
          badge: m.badge,
          rewardType: m.rewardType,
          rule: m.rule,
          isActive: true,
        },
      },
      upsert: true,
    },
  }));
  await Milestone.bulkWrite(ops, { ordered: false });
}

async function updateStreak(userId, now = new Date()) {
  let streak = await Streak.findOne({ userId });
  if (!streak) {
    streak = new Streak({ userId });
  }

  const todayKey = getIstDayKey(now);
  const yesterdayKey = getPreviousIstDayKey(now);
  const lastKey = streak.lastSavedDate ? getIstDayKey(streak.lastSavedDate) : null;

  if (!lastKey) {
    streak.currentStreak = 1;
  } else if (lastKey === todayKey) {
    if (streak.currentStreak === 0) {
      streak.currentStreak = 1;
    }
  } else if (lastKey === yesterdayKey) {
    streak.currentStreak += 1;
  } else {
    streak.currentStreak = 1;
  }

  if (streak.currentStreak > streak.longestStreak) {
    streak.longestStreak = streak.currentStreak;
  }

  streak.lastSavedDate = now;
  await streak.save();
  return streak;
}

async function getTotalSaved(userId) {
  const objectUserId =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

  const result = await Transaction.aggregate([
    { $match: { userId: objectUserId, status: 'completed' } },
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
  ]);

  return Math.max(0, result[0]?.total || 0);
}

async function checkMilestones(userId, { now = new Date() } = {}) {
  await ensureStarterMilestones();

  const [streak, totalSaved, goals, milestoneDocs, existingUserMilestones] =
    await Promise.all([
      updateStreak(userId, now),
      getTotalSaved(userId),
      Goal.find({ userId }).lean(),
      Milestone.find({ isActive: { $ne: false } }).lean(),
      UserMilestone.find({ userId }).select('code').lean(),
    ]);

  const achievedCodes = new Set(existingUserMilestones.map((um) => um.code));
  const context = { streak, totalSaved, goals };
  const newlyUnlocked = [];

  for (const milestoneDoc of milestoneDocs) {
    if (achievedCodes.has(milestoneDoc.code)) continue;
    if (!evaluateMilestoneRule(milestoneDoc.rule, context)) continue;

    if (
      milestoneDoc.rewardBudget > 0 &&
      milestoneDoc.rewardAmount > 0 &&
      milestoneDoc.rewardSpent + milestoneDoc.rewardAmount > milestoneDoc.rewardBudget
    ) {
      continue;
    }

    try {
      const unlocked = await UserMilestone.create({
        userId,
        milestoneId: milestoneDoc._id,
        code: milestoneDoc.code,
        achievedAt: now,
      });

      if (milestoneDoc.rewardAmount > 0) {
        await Milestone.findByIdAndUpdate(milestoneDoc._id, {
          $inc: { rewardSpent: milestoneDoc.rewardAmount },
        });
      }

      newlyUnlocked.push({
        code: milestoneDoc.code,
        title: milestoneDoc.title,
        description: milestoneDoc.description,
        badge: milestoneDoc.badge || '🏆',
        rewardType: milestoneDoc.rewardType,
        achievedAt: unlocked.achievedAt,
      });

      await sendNotification(userId, {
        title: `Milestone unlocked: ${milestoneDoc.title}!`,
        body: milestoneDoc.description,
        data: { code: milestoneDoc.code },
      });
    } catch (err) {
      if (err.code !== 11000) {
        throw err;
      }
    }
  }

  return {
    streak: {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      lastSavedDate: streak.lastSavedDate,
      freezeCount: streak.freezeCount,
    },
    totalSaved,
    newlyUnlocked,
  };
}

module.exports = {
  STARTER_MILESTONES,
  evaluateMilestoneRule,
  getIstDayKey,
  getPreviousIstDayKey,
  ensureStarterMilestones,
  updateStreak,
  getTotalSaved,
  checkMilestones,
};
