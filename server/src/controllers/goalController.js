const mongoose = require('mongoose');
const { Goal } = require('../models');
const { AppError } = require('../middleware/errorHandler');

function serializeGoal(goal) {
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
    deadline: goal.deadline || null,
    status: goal.status,
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
  };
}

async function createGoal(req, res, next) {
  try {
    const goal = await Goal.create({
      userId: req.user.id,
      title: req.body.title,
      targetAmount: req.body.targetAmount,
      deadline: req.body.deadline ? new Date(req.body.deadline) : undefined,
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

    const goals = await Goal.find(filter).sort({ createdAt: -1 });
    res.json({ goals: goals.map(serializeGoal) });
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

    if (req.body.title !== undefined) goal.title = req.body.title;
    if (req.body.targetAmount !== undefined) goal.targetAmount = req.body.targetAmount;
    if (req.body.deadline !== undefined) {
      goal.deadline = req.body.deadline ? new Date(req.body.deadline) : null;
    }

    if (req.body.status !== undefined) {
      goal.status = req.body.status;
    } else if (goal.savedAmount >= goal.targetAmount && goal.status !== 'paused') {
      goal.status = 'completed';
    } else if (goal.savedAmount < goal.targetAmount && goal.status === 'completed') {
      goal.status = 'active';
    }

    await goal.save();
    res.json({ goal: serializeGoal(goal) });
  } catch (err) {
    next(err);
  }
}

module.exports = { serializeGoal, createGoal, listGoals, updateGoal };
