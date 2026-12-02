const mongoose = require('mongoose');
const { Milestone, UserMilestone } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { ensureStarterMilestones } = require('../services/milestoneEngine');
const { recordAuditLog } = require('../services/auditService');

function serializeMilestone(m, unlockedCount = 0) {
  return {
    id: m._id.toString(),
    code: m.code,
    title: m.title,
    description: m.description,
    badge: m.badge || '🏆',
    rule: m.rule,
    rewardType: m.rewardType,
    rewardAmount: m.rewardAmount || 0,
    rewardBudget: m.rewardBudget || 0,
    rewardSpent: m.rewardSpent || 0,
    isActive: m.isActive !== false,
    unlockedCount,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

async function listMilestones(_req, res, next) {
  try {
    await ensureStarterMilestones();
    const [milestones, unlockAgg] = await Promise.all([
      Milestone.find({}).sort({ createdAt: 1 }).lean(),
      UserMilestone.aggregate([
        { $group: { _id: '$code', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(unlockAgg.map((item) => [item._id, item.count]));
    res.json({
      milestones: milestones.map((m) => serializeMilestone(m, countMap.get(m.code) || 0)),
    });
  } catch (err) {
    next(err);
  }
}

async function createMilestone(req, res, next) {
  try {
    const code = req.body.code.toUpperCase().trim();
    const existing = await Milestone.findOne({ code });
    if (existing) {
      throw new AppError('Milestone code already exists', 409, 'MILESTONE_EXISTS');
    }

    const milestone = await Milestone.create({
      code,
      title: req.body.title,
      description: req.body.description || '',
      badge: req.body.badge || '🏆',
      rule: req.body.rule,
      rewardType: req.body.rewardType || 'badge',
      rewardAmount: req.body.rewardAmount ?? 0,
      rewardBudget: req.body.rewardBudget ?? 0,
      isActive: req.body.isActive ?? true,
    });

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'MILESTONE_CREATED',
      targetType: 'milestone',
      targetId: milestone._id.toString(),
      details: { code: milestone.code, title: milestone.title },
    });

    res.status(201).json({ milestone: serializeMilestone(milestone) });
  } catch (err) {
    next(err);
  }
}

async function updateMilestone(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid milestone ID', 400, 'INVALID_MILESTONE_ID');
    }

    const milestone = await Milestone.findById(id);
    if (!milestone) {
      throw new AppError('Milestone not found', 404, 'MILESTONE_NOT_FOUND');
    }

    const updatable = [
      'title',
      'description',
      'badge',
      'rule',
      'rewardType',
      'rewardAmount',
      'rewardBudget',
      'isActive',
    ];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        milestone[field] = req.body[field];
      }
    }

    await milestone.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'MILESTONE_UPDATED',
      targetType: 'milestone',
      targetId: milestone._id.toString(),
      details: { code: milestone.code, changes: req.body },
    });

    res.json({ milestone: serializeMilestone(milestone) });
  } catch (err) {
    next(err);
  }
}

module.exports = { listMilestones, createMilestone, updateMilestone };
