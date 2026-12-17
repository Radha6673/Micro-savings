const mongoose = require('mongoose');
const { Sweep, Goal } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { serializeGoal } = require('./goalController');
const { serializeTransaction } = require('./savingsController');
const {
  getOrCreateRoundupState,
  recordSpend,
  sweepPendingRoundups,
} = require('../services/roundup');

function serializeRoundupState(state) {
  return {
    enabled: state.enabled,
    roundTo: state.roundTo,
    sweepThreshold: state.sweepThreshold,
    autoSweep: state.autoSweep,
    defaultGoalId: state.defaultGoalId ? state.defaultGoalId.toString() : null,
    pendingAmount: state.pendingAmount,
    pendingCount: state.pendingCount,
    lastSweptAt: state.lastSweptAt,
    recentSpends: (state.recentSpends || []).map((s) => ({
      id: s._id?.toString(),
      merchant: s.merchant,
      spendAmount: s.spendAmount,
      roundupAmount: s.roundupAmount,
      swept: Boolean(s.swept),
      createdAt: s.createdAt,
    })),
  };
}

function serializeSweep(sweep) {
  return {
    id: sweep._id.toString(),
    goalId: sweep.goalId?._id ? sweep.goalId._id.toString() : sweep.goalId?.toString() || null,
    goalTitle: sweep.goalId?.title || null,
    transactionId: sweep.transactionId ? sweep.transactionId.toString() : null,
    amount: sweep.amount,
    spendCount: sweep.spendCount,
    trigger: sweep.trigger,
    status: sweep.status,
    createdAt: sweep.createdAt,
  };
}

async function getRoundups(req, res, next) {
  try {
    const [state, sweeps] = await Promise.all([
      getOrCreateRoundupState(req.user.id),
      Sweep.find({ userId: req.user.id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('goalId', 'title'),
    ]);

    res.json({
      roundup: serializeRoundupState(state),
      sweeps: sweeps.map(serializeSweep),
    });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const state = await getOrCreateRoundupState(req.user.id);
    const { enabled, roundTo, sweepThreshold, autoSweep, defaultGoalId } = req.body;

    if (enabled !== undefined) state.enabled = enabled;
    if (roundTo !== undefined) state.roundTo = roundTo;
    if (sweepThreshold !== undefined) state.sweepThreshold = sweepThreshold;
    if (autoSweep !== undefined) state.autoSweep = autoSweep;

    if (defaultGoalId !== undefined) {
      if (defaultGoalId === null || defaultGoalId === '') {
        state.defaultGoalId = null;
      } else {
        if (!mongoose.isValidObjectId(defaultGoalId)) {
          throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
        }
        const goal = await Goal.findOne({ _id: defaultGoalId, userId: req.user.id });
        if (!goal) {
          throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
        }
        state.defaultGoalId = goal._id;
      }
    }

    await state.save();
    res.json({ roundup: serializeRoundupState(state) });
  } catch (err) {
    next(err);
  }
}

async function simulateSpend(req, res, next) {
  try {
    const { spendAmount, merchant, goalId } = req.body;
    const outcome = await recordSpend(req.user.id, {
      spendAmount,
      merchant,
      goalId,
    });

    const response = {
      spendAmount: outcome.spendAmount,
      roundupAmount: outcome.roundupAmount,
      autoSwept: outcome.autoSwept,
      roundup: serializeRoundupState(outcome.state),
    };

    if (outcome.sweepResult) {
      const sr = outcome.sweepResult;
      response.sweep = serializeSweep(sr.sweep);
      response.transaction = serializeTransaction(sr.transaction);
      response.goal = sr.goal ? serializeGoal(sr.goal) : null;
      response.streak = sr.milestoneResult.streak;
      response.totalSaved = sr.milestoneResult.totalSaved;
      response.level = sr.milestoneResult.level;
      response.newlyUnlocked = sr.milestoneResult.newlyUnlocked;
    }

    res.status(201).json(response);
  } catch (err) {
    next(err);
  }
}

async function sweepNow(req, res, next) {
  try {
    const idempotencyKey =
      req.body.idempotencyKey || req.headers['idempotency-key'] || undefined;

    const result = await sweepPendingRoundups(req.user.id, {
      goalId: req.body.goalId || null,
      trigger: 'manual',
      idempotencyKey,
    });

    if (result.idempotentReplay) {
      return res.status(200).json({
        sweep: serializeSweep(result.sweep),
        roundup: serializeRoundupState(result.state),
        idempotentReplay: true,
      });
    }

    return res.status(201).json({
      sweep: serializeSweep(result.sweep),
      transaction: serializeTransaction(result.transaction),
      goal: result.goal ? serializeGoal(result.goal) : null,
      roundup: serializeRoundupState(result.state),
      streak: result.milestoneResult.streak,
      totalSaved: result.milestoneResult.totalSaved,
      level: result.milestoneResult.level,
      newlyUnlocked: result.milestoneResult.newlyUnlocked,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getRoundups,
  updateSettings,
  simulateSpend,
  sweepNow,
};
