const mongoose = require('mongoose');
const { Streak, Milestone, UserMilestone, Transaction, Goal } = require('../models');
const { sendNotification } = require('./notificationService');
const { completeReferralRewardIfEligible } = require('./referralService');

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

function getIstDayDiff(earlierDate, laterDate) {
  const d1 = new Date(`${getIstDayKey(earlierDate)}T00:00:00.000Z`);
  const d2 = new Date(`${getIstDayKey(laterDate)}T00:00:00.000Z`);
  return Math.round((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000));
}

const STARTER_MILESTONES = [
  {
    code: 'FIRST_GOAL',
    title: 'Dreamer',
    description: 'Create your first savings goal.',
    badge: '🌟',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'goal_created', count: 1 },
  },
  {
    code: 'FIRST_SAVE',
    title: 'First Step',
    description: 'Make your very first saving deposit.',
    badge: '🌱',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'total_saved', min: 1 },
  },
  {
    code: 'STREAK_3',
    title: 'Warming Up',
    description: 'Save 3 days in a row.',
    badge: '🔥',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'streak', days: 3 },
  },
  {
    code: 'STREAK_7',
    title: 'Week Warrior',
    description: 'Save 7 days in a row. Earns 1 streak freeze.',
    badge: '⚡',
    rewardType: 'badge',
    freezeTokens: 1,
    rule: { type: 'streak', days: 7 },
  },
  {
    code: 'STREAK_14',
    title: 'Fortnight Focus',
    description: 'Save 14 days in a row.',
    badge: '💪',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'streak', days: 14 },
  },
  {
    code: 'STREAK_30',
    title: 'Habit Builder',
    description: 'Save 30 days in a row. Earns 1 streak freeze.',
    badge: '👑',
    rewardType: 'level',
    freezeTokens: 1,
    rule: { type: 'streak', days: 30 },
  },
  {
    code: 'STREAK_100',
    title: 'Centurion',
    description: 'Save 100 days in a row.',
    badge: '🏅',
    rewardType: 'level',
    freezeTokens: 0,
    rule: { type: 'streak', days: 100 },
  },
  {
    code: 'SAVED_100',
    title: 'First Hundred',
    description: 'Reach ₹100 in total savings.',
    badge: '💵',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'total_saved', min: 100 },
  },
  {
    code: 'SAVED_500',
    title: 'Half a Thousand',
    description: 'Reach ₹500 in total savings.',
    badge: '🪙',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'total_saved', min: 500 },
  },
  {
    code: 'SAVED_1000',
    title: 'Four Digits',
    description: 'Reach ₹1,000 in total savings.',
    badge: '💎',
    rewardType: 'bonus',
    freezeTokens: 0,
    rule: { type: 'total_saved', min: 1000 },
  },
  {
    code: 'SAVED_5000',
    title: 'High Five',
    description: 'Reach ₹5,000 in total savings.',
    badge: '🚀',
    rewardType: 'level',
    freezeTokens: 0,
    rule: { type: 'total_saved', min: 5000 },
  },
  {
    code: 'GOAL_50_PERCENT',
    title: 'Halfway There',
    description: 'Reach 50% of any savings goal.',
    badge: '🎯',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'goal_progress', percent: 50 },
  },
  {
    code: 'GOAL_90_PERCENT',
    title: 'Final Stretch',
    description: 'Reach 90% of any savings goal.',
    badge: '🏁',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'goal_progress', percent: 90 },
  },
  {
    code: 'GOAL_COMPLETED',
    title: 'Goal Getter',
    description: 'Complete your first savings goal.',
    badge: '🏆',
    rewardType: 'bonus',
    freezeTokens: 0,
    rule: { type: 'goal_completed', count: 1 },
  },
  {
    code: 'COMEBACK',
    title: 'Bounce Back',
    description: 'Save within 3 days after missing a streak.',
    badge: '🌈',
    rewardType: 'badge',
    freezeTokens: 0,
    rule: { type: 'comeback', maxDays: 3 },
  },
];

function getSaverLevel(totalSaved = 0, unlockedCount = 0) {
  if (totalSaved >= 5000 || unlockedCount >= 10) {
    return { name: 'Pro', level: 3, nextThreshold: null };
  }
  if (totalSaved >= 1000 || unlockedCount >= 5) {
    return { name: 'Builder', level: 2, nextThreshold: 5000 };
  }
  return { name: 'Starter', level: 1, nextThreshold: 1000 };
}

function evaluateMilestoneRule(rule, { streak, totalSaved, goals, now = new Date() }) {
  if (!rule || typeof rule !== 'object') return false;

  switch (rule.type) {
    case 'total_saved':
      return totalSaved >= Number(rule.min || 0);
    case 'streak':
      return (streak?.currentStreak || 0) >= Number(rule.days || 0);
    case 'goal_created':
      return goals.length >= Number(rule.count || 1);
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
    case 'comeback': {
      if (!streak?.streakBrokenAt) return false;
      const diff = getIstDayDiff(streak.streakBrokenAt, now);
      return diff >= 0 && diff <= Number(rule.maxDays || 3);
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
          freezeTokens: m.freezeTokens || 0,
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
    if (streak.currentStreak > 0) {
      streak.streakBrokenAt = now;
    }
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

async function checkMilestones(userId, { now = new Date(), skipStreakUpdate = false } = {}) {
  await ensureStarterMilestones();

  const [streak, totalSaved, goals, milestoneDocs, existingUserMilestones] =
    await Promise.all([
      skipStreakUpdate
        ? Streak.findOne({ userId }).then((s) => s || new Streak({ userId }))
        : updateStreak(userId, now),
      getTotalSaved(userId),
      Goal.find({ userId }).lean(),
      Milestone.find({ isActive: { $ne: false } }).lean(),
      UserMilestone.find({ userId }).select('code').lean(),
    ]);

  const achievedCodes = new Set(existingUserMilestones.map((um) => um.code));
  const context = { streak, totalSaved, goals, now };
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

      if (milestoneDoc.freezeTokens > 0 && (streak.freezeCount || 0) < 2) {
        streak.freezeCount = Math.min(2, (streak.freezeCount || 0) + milestoneDoc.freezeTokens);
        await streak.save();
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

  if (totalSaved > 0) {
    const rewardedReferral = await completeReferralRewardIfEligible(userId);
    if (rewardedReferral) {
      const refreshedStreak = await Streak.findOne({ userId }).select('freezeCount').lean();
      if (refreshedStreak) {
        streak.freezeCount = refreshedStreak.freezeCount;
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
    level: getSaverLevel(totalSaved, achievedCodes.size + newlyUnlocked.length),
    newlyUnlocked,
  };
}

module.exports = {
  STARTER_MILESTONES,
  evaluateMilestoneRule,
  getSaverLevel,
  getIstDayKey,
  getPreviousIstDayKey,
  ensureStarterMilestones,
  updateStreak,
  getTotalSaved,
  checkMilestones,
};
