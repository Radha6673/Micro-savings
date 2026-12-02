const mongoose = require('mongoose');
const { Goal, Transaction, AppConfig } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { checkMilestones } = require('../services/milestoneEngine');
const { serializeGoal } = require('./goalController');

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

async function deposit(req, res, next) {
  try {
    const { amount, goalId } = req.body;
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
      throw new AppError('Savings deposits are temporarily paused for maintenance', 503, 'MAINTENANCE_MODE');
    }
    const minSave = config?.minSaveAmount ?? 1;
    const maxSave = config?.maxSaveAmount ?? 100000;
    if (amount < minSave || amount > maxSave) {
      throw new AppError(
        `Deposit amount must be between ₹${minSave} and ₹${maxSave}`,
        400,
        'AMOUNT_OUT_OF_RANGE'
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
      if (goal.status === 'paused') {
        throw new AppError('Cannot deposit into a paused goal', 400, 'GOAL_PAUSED');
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

    const milestoneResult = await checkMilestones(req.user.id);

    return res.status(201).json({
      transaction: serializeTransaction(transaction),
      goal: goal ? serializeGoal(goal) : null,
      streak: milestoneResult.streak,
      totalSaved: milestoneResult.totalSaved,
      newlyUnlocked: milestoneResult.newlyUnlocked,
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

module.exports = { serializeTransaction, deposit, history };
