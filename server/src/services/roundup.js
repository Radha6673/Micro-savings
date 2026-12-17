const mongoose = require('mongoose');
const {
  PendingRoundup,
  Sweep,
  Goal,
  Transaction,
  AppConfig,
} = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { checkMilestones } = require('./milestoneEngine');
const { trackEvent } = require('./analyticsService');

const ALLOWED_ROUND_TO = [10, 50, 100];
const MAX_RECENT_SPENDS = 20;

function roundCurrency(value) {
  return Math.round(Number(value) * 100) / 100;
}

function calculateRoundup(spendAmount, roundTo = 10) {
  const numericSpend = Number(spendAmount);
  if (!Number.isFinite(numericSpend) || numericSpend <= 0) {
    throw new AppError('Spend amount must be greater than ₹0', 400, 'INVALID_SPEND_AMOUNT');
  }
  const bucket = ALLOWED_ROUND_TO.includes(Number(roundTo)) ? Number(roundTo) : 10;
  const remainder = roundCurrency(numericSpend % bucket);
  if (remainder === 0) {
    return 0;
  }
  return roundCurrency(bucket - remainder);
}

async function getOrCreateRoundupState(userId) {
  let state = await PendingRoundup.findOne({ userId });
  if (!state) {
    state = await PendingRoundup.create({ userId });
  }
  return state;
}

async function assertNotInMaintenance() {
  const config = await AppConfig.findOne({ key: 'global' }).lean();
  if (config?.maintenanceMode) {
    throw new AppError(
      'Savings deposits are temporarily paused for maintenance',
      503,
      'MAINTENANCE_MODE'
    );
  }
}

async function resolveTargetGoal(userId, explicitGoalId, defaultGoalId) {
  if (explicitGoalId) {
    if (!mongoose.isValidObjectId(explicitGoalId)) {
      throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
    }
    const goal = await Goal.findOne({ _id: explicitGoalId, userId });
    if (!goal) {
      throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
    }
    if (goal.status !== 'active') {
      throw new AppError(
        `Cannot deposit into a ${goal.status} goal`,
        409,
        'GOAL_NOT_ACTIVE'
      );
    }
    return goal;
  }

  if (defaultGoalId && mongoose.isValidObjectId(defaultGoalId)) {
    const fallbackGoal = await Goal.findOne({
      _id: defaultGoalId,
      userId,
      status: 'active',
    });
    if (fallbackGoal) {
      return fallbackGoal;
    }
  }

  return null;
}

async function sweepPendingRoundups(
  userId,
  { goalId = null, trigger = 'manual', idempotencyKey } = {}
) {
  await assertNotInMaintenance();

  if (idempotencyKey) {
    const existingSweep = await Sweep.findOne({ userId, idempotencyKey }).lean();
    if (existingSweep) {
      const state = await getOrCreateRoundupState(userId);
      return {
        sweep: existingSweep,
        state,
        idempotentReplay: true,
      };
    }
  }

  const state = await getOrCreateRoundupState(userId);
  const sweepAmount = roundCurrency(state.pendingAmount);

  if (sweepAmount < 1) {
    throw new AppError(
      'Accumulate at least ₹1 in pending round-ups before sweeping',
      400,
      'NOTHING_TO_SWEEP'
    );
  }

  const goal = await resolveTargetGoal(userId, goalId, state.defaultGoalId);
  const spendCount = state.pendingCount || 0;

  const transaction = await Transaction.create({
    userId,
    goalId: goal ? goal._id : undefined,
    amount: sweepAmount,
    type: 'roundup',
    status: 'completed',
    idempotencyKey: idempotencyKey ? `roundup_${idempotencyKey}` : undefined,
  });

  if (goal) {
    goal.savedAmount = roundCurrency(goal.savedAmount + sweepAmount);
    if (goal.savedAmount >= goal.targetAmount) {
      goal.status = 'completed';
    }
    await goal.save();
  }

  const sweep = await Sweep.create({
    userId,
    goalId: goal ? goal._id : null,
    transactionId: transaction._id,
    amount: sweepAmount,
    spendCount,
    trigger,
    idempotencyKey: idempotencyKey || undefined,
    status: 'completed',
  });

  state.pendingAmount = 0;
  state.pendingCount = 0;
  state.lastSweptAt = new Date();
  state.recentSpends.forEach((entry) => {
    entry.swept = true;
  });
  await state.save();

  const milestoneResult = await checkMilestones(userId);

  await trackEvent({
    userId,
    eventName: 'roundup_swept',
    properties: {
      amount: sweepAmount,
      spendCount,
      trigger,
      hasGoal: Boolean(goal),
    },
  });

  return {
    sweep,
    transaction,
    goal,
    state,
    milestoneResult,
  };
}

async function recordSpend(
  userId,
  { spendAmount, merchant = 'Everyday Spend', goalId = null } = {}
) {
  await assertNotInMaintenance();
  const state = await getOrCreateRoundupState(userId);

  if (!state.enabled) {
    throw new AppError(
      'Round-ups are currently paused in your settings',
      409,
      'ROUNDUPS_PAUSED'
    );
  }

  const numericSpend = roundCurrency(spendAmount);
  const roundupAmount = calculateRoundup(numericSpend, state.roundTo);

  state.recentSpends.unshift({
    merchant: String(merchant || 'Everyday Spend').trim() || 'Everyday Spend',
    spendAmount: numericSpend,
    roundupAmount,
    swept: roundupAmount === 0,
    createdAt: new Date(),
  });
  if (state.recentSpends.length > MAX_RECENT_SPENDS) {
    state.recentSpends = state.recentSpends.slice(0, MAX_RECENT_SPENDS);
  }

  if (roundupAmount > 0) {
    state.pendingAmount = roundCurrency(state.pendingAmount + roundupAmount);
    state.pendingCount += 1;
  }
  await state.save();

  await trackEvent({
    userId,
    eventName: 'roundup_recorded',
    properties: {
      spendAmount: numericSpend,
      roundupAmount,
      roundTo: state.roundTo,
    },
  });

  let sweepResult = null;
  if (state.autoSweep && state.pendingAmount >= state.sweepThreshold) {
    sweepResult = await sweepPendingRoundups(userId, {
      goalId,
      trigger: 'auto_threshold',
    });
  }

  return {
    spendAmount: numericSpend,
    roundupAmount,
    autoSwept: Boolean(sweepResult),
    sweepResult,
    state: sweepResult ? sweepResult.state : state,
  };
}

async function runWeeklyRoundupSweeps() {
  const candidates = await PendingRoundup.find({
    enabled: true,
    pendingAmount: { $gte: 1 },
  })
    .select('userId')
    .lean();

  let sweptUsers = 0;
  for (const item of candidates) {
    try {
      await sweepPendingRoundups(item.userId, { trigger: 'weekly_cron' });
      sweptUsers += 1;
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[RoundupWeeklySweep] Error for user', item.userId, err.message);
      }
    }
  }
  return { sweptUsers };
}

module.exports = {
  ALLOWED_ROUND_TO,
  roundCurrency,
  calculateRoundup,
  getOrCreateRoundupState,
  sweepPendingRoundups,
  recordSpend,
  runWeeklyRoundupSweeps,
};
