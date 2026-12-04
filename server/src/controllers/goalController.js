const mongoose = require('mongoose');
const { Goal, Transaction, AppConfig } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { checkMilestones } = require('../services/milestoneEngine');
const { trackEvent } = require('../services/analyticsService');

function computeProjectedDate(goal, avgDailySaved) {
  if (goal.status !== 'active' || avgDailySaved <= 0) return null;
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  if (remaining === 0) return null;
  const daysNeeded = Math.ceil(remaining / avgDailySaved);
  return new Date(Date.now() + daysNeeded * 24 * 60 * 60 * 1000);
}

function serializeGoal(goal, avgDailySaved = 0) {
  const remainingAmount = Math.max(0, goal.targetAmount - goal.savedAmount);
  const progressPercent =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
      : 0;

  let nudge = null;
  if (goal.status === 'active' && progressPercent >= 50 && remainingAmount > 0) {
    nudge = `You're ${progressPercent}% there — just ₹${remainingAmount} more!`;
  }

  return {
    id: goal._id.toString(),
    title: goal.title,
    targetAmount: goal.targetAmount,
    savedAmount: goal.savedAmount,
    remainingAmount,
    progressPercent,
    nudge,
    template: goal.template || 'custom',
    isDefault: Boolean(goal.isDefault),
    projectedDate: computeProjectedDate(goal, avgDailySaved),
    deadline: goal.deadline || null,
    status: goal.status,
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
  };
}

async function getUserAvgDailySaved(userId) {
  const objectUserId =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [oldestTx, sumAgg] = await Promise.all([
    Transaction.findOne({ userId: objectUserId, status: 'completed' })
      .sort({ createdAt: 1 })
      .select('createdAt')
      .lean(),
    Transaction.aggregate([
      {
        $match: {
          userId: objectUserId,
          status: 'completed',
          type: { $in: ['deposit', 'roundup'] },
          createdAt: { $gte: thirtyDaysAgo },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  if (!oldestTx || oldestTx.createdAt > sevenDaysAgo) {
    return 0;
  }
  const daysSpan = Math.max(
    7,
    Math.min(30, Math.ceil((Date.now() - oldestTx.createdAt.getTime()) / (24 * 60 * 60 * 1000)))
  );
  return (sumAgg[0]?.total || 0) / daysSpan;
}

async function createGoal(req, res, next) {
  try {
    const config = await AppConfig.findOne({ key: 'global' }).lean();
    const maxActiveGoals = config?.maxActiveGoals ?? 5;
    const activeCount = await Goal.countDocuments({
      userId: req.user.id,
      status: 'active',
    });

    if (activeCount >= maxActiveGoals) {
      throw new AppError(
        `Maximum of ${maxActiveGoals} active goals reached`,
        409,
        'GOAL_LIMIT_REACHED'
      );
    }

    if (req.body.isDefault) {
      await Goal.updateMany({ userId: req.user.id }, { isDefault: false });
    }

    const goal = await Goal.create({
      userId: req.user.id,
      title: req.body.title,
      targetAmount: req.body.targetAmount,
      template: req.body.template || 'custom',
      isDefault: Boolean(req.body.isDefault),
      deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
    });

    await checkMilestones(req.user.id, { skipStreakUpdate: true });
    await trackEvent({
      userId: req.user.id,
      eventName: 'goal_created',
      properties: { template: goal.template, deadlineSet: Boolean(goal.deadline) },
    });

    res.status(201).json({ goal: serializeGoal(goal) });
  } catch (err) {
    next(err);
  }
}

async function listGoals(req, res, next) {
  try {
    const filter = { userId: req.user.id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const [goals, avgDailySaved] = await Promise.all([
      Goal.find(filter).sort({ createdAt: -1 }),
      getUserAvgDailySaved(req.user.id),
    ]);
    res.json({ goals: goals.map((g) => serializeGoal(g, avgDailySaved)) });
  } catch (err) {
    next(err);
  }
}

async function updateGoal(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
    }

    const goal = await Goal.findOne({ _id: id, userId: req.user.id });
    if (!goal) {
      throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
    }

    if (req.body.isDefault) {
      await Goal.updateMany({ userId: req.user.id }, { isDefault: false });
      goal.isDefault = true;
    } else if (req.body.isDefault === false) {
      goal.isDefault = false;
    }

    if (req.body.title !== undefined) goal.title = req.body.title;
    if (req.body.targetAmount !== undefined) goal.targetAmount = req.body.targetAmount;
    if (req.body.template !== undefined) goal.template = req.body.template;
    if (req.body.deadline !== undefined) {
      goal.deadline = req.body.deadline ? new Date(req.body.deadline) : null;
    }

    if (req.body.status !== undefined) {
      goal.status = req.body.status;
    } else if (goal.savedAmount >= goal.targetAmount && goal.status !== 'paused' && goal.status !== 'archived') {
      goal.status = 'completed';
    } else if (goal.savedAmount < goal.targetAmount && goal.status === 'completed') {
      goal.status = 'active';
    }

    await goal.save();
    const avgDailySaved = await getUserAvgDailySaved(req.user.id);
    res.json({ goal: serializeGoal(goal, avgDailySaved) });
  } catch (err) {
    next(err);
  }
}

async function getGoalDetail(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
    }

    const goal = await Goal.findOne({ _id: id, userId: req.user.id });
    if (!goal) {
      throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
    }

    const [avgDailySaved, transactions] = await Promise.all([
      getUserAvgDailySaved(req.user.id),
      Transaction.find({ userId: req.user.id, goalId: goal._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    res.json({
      goal: serializeGoal(goal, avgDailySaved),
      transactions: transactions.map((tx) => ({
        id: tx._id.toString(),
        amount: tx.amount,
        type: tx.type,
        status: tx.status,
        createdAt: tx.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  serializeGoal,
  getUserAvgDailySaved,
  createGoal,
  listGoals,
  getGoalDetail,
  updateGoal,
};
