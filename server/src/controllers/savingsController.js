const mongoose = require('mongoose');
const { Goal, Transaction, AppConfig } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { checkMilestones, getIstDayKey, getTotalSaved } = require('../services/milestoneEngine');
const { sendNotification } = require('../services/notificationService');
const { serializeGoal } = require('./goalController');
const { trackEvent } = require('../services/analyticsService');

const GRACE_WINDOW_MS = 15 * 60 * 1000;

function serializeTransaction(tx) {
  return {
    id: tx._id.toString(),
    goalId: tx.goalId?._id ? tx.goalId._id.toString() : tx.goalId?.toString() || null,
    goalTitle: tx.goalId?.title || null,
    amount: tx.amount,
    type: tx.type,
    status: tx.status,
    partnerOrderId: tx.partnerOrderId || null,
    createdAt: tx.createdAt,
  };
}

function getEffectiveSaveDate(initiatedAt) {
  const now = new Date();
  if (!initiatedAt) return now;
  const parsed = new Date(initiatedAt);
  if (Number.isNaN(parsed.getTime())) return now;
  const diff = now.getTime() - parsed.getTime();
  if (diff >= 0 && diff <= GRACE_WINDOW_MS) {
    return parsed;
  }
  return now;
}

async function getTodaySavedTotal(userId) {
  const istDay = getIstDayKey(new Date());
  const istStart = new Date(`${istDay}T00:00:00.000+05:30`);
  const agg = await Transaction.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        status: 'completed',
        type: { $in: ['deposit', 'roundup'] },
        createdAt: { $gte: istStart },
      },
    },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return agg[0]?.total || 0;
}

async function deposit(req, res, next) {
  try {
    const { amount, goalId, initiatedAt } = req.body;
    const idempotencyKey =
      req.body.idempotencyKey || req.headers['idempotency-key'] || undefined;

    if (idempotencyKey) {
      const existing = await Transaction.findOne({
        userId: req.user.id,
        idempotencyKey,
      });
      if (existing) {
        return res.status(200).json({
          transaction: serializeTransaction(existing),
          idempotentReplay: true,
        });
      }
    }

    const config = await AppConfig.findOne({ key: 'global' }).lean();
    if (config?.maintenanceMode) {
      throw new AppError(
        'Savings deposits are temporarily paused for maintenance',
        503,
        'MAINTENANCE_MODE'
      );
    }

    const minSave = config?.minSaveAmount ?? 1;
    const maxSave = config?.maxSaveAmount ?? 5000;
    const maxDaily = config?.maxDailySaveAmount ?? 10000;

    if (amount < minSave || amount > maxSave) {
      throw new AppError(
        `Deposit amount must be between ₹${minSave} and ₹${maxSave}`,
        422,
        'LIMIT_EXCEEDED'
      );
    }

    const todayTotal = await getTodaySavedTotal(req.user.id);
    if (todayTotal + amount > maxDaily) {
      throw new AppError(
        `Daily save limit of ₹${maxDaily} exceeded`,
        422,
        'LIMIT_EXCEEDED'
      );
    }

    let goal = null;
    if (goalId) {
      if (!mongoose.isValidObjectId(goalId)) {
        throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
      }
      goal = await Goal.findOne({ _id: goalId, userId: req.user.id });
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
    }

    let transaction;
    try {
      transaction = await Transaction.create({
        userId: req.user.id,
        goalId: goal ? goal._id : undefined,
        amount,
        type: 'deposit',
        status: 'completed',
        idempotencyKey,
      });
    } catch (err) {
      if (err.code === 11000 && idempotencyKey) {
        const existing = await Transaction.findOne({
          userId: req.user.id,
          idempotencyKey,
        });
        if (existing) {
          return res.status(200).json({
            transaction: serializeTransaction(existing),
            idempotentReplay: true,
          });
        }
      }
      throw err;
    }

    if (goal) {
      goal.savedAmount += amount;
      if (goal.savedAmount >= goal.targetAmount) {
        goal.status = 'completed';
      }
      await goal.save();
    }

    const effectiveNow = getEffectiveSaveDate(initiatedAt);
    const milestoneResult = await checkMilestones(req.user.id, { now: effectiveNow });

    await trackEvent({
      userId: req.user.id,
      eventName: 'save_confirmed',
      properties: { amount, hasGoal: Boolean(goal) },
    });

    return res.status(201).json({
      transaction: serializeTransaction(transaction),
      goal: goal ? serializeGoal(goal) : null,
      streak: milestoneResult.streak,
      totalSaved: milestoneResult.totalSaved,
      level: milestoneResult.level,
      newlyUnlocked: milestoneResult.newlyUnlocked,
    });
  } catch (err) {
    return next(err);
  }
}

async function withdraw(req, res, next) {
  try {
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    const { goalId, reason } = req.body;
    const idempotencyKey =
      req.body.idempotencyKey || req.headers['idempotency-key'] || undefined;

    if (idempotencyKey) {
      const existing = await Transaction.findOne({
        userId: req.user.id,
        idempotencyKey,
      });
      if (existing) {
        return res.status(200).json({
          transaction: serializeTransaction(existing),
          idempotentReplay: true,
        });
      }
    }

    const config = await AppConfig.findOne({ key: 'global' }).lean();
    if (config?.maintenanceMode) {
      throw new AppError(
        'Savings withdrawals are temporarily paused for maintenance',
        503,
        'MAINTENANCE_MODE'
      );
    }

    if (!Number.isFinite(amount) || amount < 1) {
      throw new AppError('Withdrawal amount must be at least ₹1', 422, 'INVALID_AMOUNT');
    }

    const [totalSaved, userGoals] = await Promise.all([
      getTotalSaved(req.user.id),
      Goal.find({ userId: req.user.id }),
    ]);

    if (amount > totalSaved) {
      throw new AppError(
        `Insufficient savings balance (available: ₹${totalSaved})`,
        422,
        'INSUFFICIENT_BALANCE'
      );
    }

    let goal = null;
    if (goalId) {
      if (!mongoose.isValidObjectId(goalId)) {
        throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
      }
      goal = userGoals.find((g) => g._id.toString() === goalId) || null;
      if (!goal) {
        throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
      }
      if (amount > goal.savedAmount) {
        throw new AppError(
          `Insufficient balance in "${goal.title}" (available: ₹${goal.savedAmount})`,
          422,
          'INSUFFICIENT_GOAL_BALANCE'
        );
      }
    } else {
      const allocatedToGoals = userGoals.reduce((sum, g) => sum + (g.savedAmount || 0), 0);
      const unallocatedBalance = Math.max(0, Math.round((totalSaved - allocatedToGoals) * 100) / 100);
      if (amount > unallocatedBalance) {
        throw new AppError(
          `General Savings only has ₹${unallocatedBalance} unallocated. Please select a goal to withdraw from.`,
          422,
          'INSUFFICIENT_GENERAL_BALANCE'
        );
      }
    }

    let transaction;
    try {
      transaction = await Transaction.create({
        userId: req.user.id,
        goalId: goal ? goal._id : undefined,
        amount,
        type: 'withdraw',
        status: 'completed',
        idempotencyKey,
      });
    } catch (err) {
      if (err.code === 11000 && idempotencyKey) {
        const existing = await Transaction.findOne({
          userId: req.user.id,
          idempotencyKey,
        });
        if (existing) {
          return res.status(200).json({
            transaction: serializeTransaction(existing),
            idempotentReplay: true,
          });
        }
      }
      throw err;
    }

    if (goal) {
      goal.savedAmount = Math.max(0, Math.round((goal.savedAmount - amount) * 100) / 100);
      if (goal.status === 'completed' && goal.savedAmount < goal.targetAmount) {
        goal.status = 'active';
      }
      await goal.save();
    }

    const updatedTotalSaved = await getTotalSaved(req.user.id);

    await sendNotification(req.user.id, {
      category: 'transactional',
      code: 'WITHDRAWAL_COMPLETED',
      title: `Withdrawal of ₹${amount} processed`,
      body: goal
        ? `₹${amount} withdrawn from "${goal.title}" (simulated MVP balance).`
        : `₹${amount} withdrawn from General Savings (simulated MVP balance).`,
      data: { transactionId: transaction._id.toString(), amount },
    });

    await trackEvent({
      userId: req.user.id,
      eventName: 'withdraw_confirmed',
      properties: {
        amount,
        hasGoal: Boolean(goal),
        reason: reason || null,
      },
    });

    return res.status(201).json({
      transaction: serializeTransaction(transaction),
      goal: goal ? serializeGoal(goal) : null,
      totalSaved: updatedTotalSaved,
    });
  } catch (err) {
    return next(err);
  }
}

async function history(req, res, next) {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 20;
    const filter = { userId: req.user.id };

    if (req.query.type) {
      filter.type = req.query.type;
    }
    if (req.query.goalId) {
      if (!mongoose.isValidObjectId(req.query.goalId)) {
        throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
      }
      filter.goalId = req.query.goalId;
    }
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) {
        filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000+05:30`);
      }
      if (req.query.to) {
        filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999+05:30`);
      }
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('goalId', 'title'),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      transactions: transactions.map(serializeTransaction),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportStatement(req, res, next) {
  try {
    const filter = { userId: req.user.id };
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) {
        filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000+05:30`);
      }
      if (req.query.to) {
        filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999+05:30`);
      }
    }

    const rows = await Transaction.find(filter)
      .sort({ createdAt: -1 })
      .limit(1000)
      .populate('goalId', 'title')
      .lean();

    const header = 'Transaction ID,Date (IST),Type,Goal,Amount (INR),Status';
    const csvLines = rows.map((tx) => {
      const dateStr = new Date(tx.createdAt).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      });
      const goalName = (tx.goalId?.title || 'General Savings').replace(/"/g, '""');
      return `"${tx._id}","${dateStr}","${tx.type}","${goalName}",${tx.amount},"${tx.status}"`;
    });

    const csv = [header, ...csvLines].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="microsave-statement.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = { serializeTransaction, deposit, withdraw, history, exportStatement };
