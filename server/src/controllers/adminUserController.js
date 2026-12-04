const mongoose = require('mongoose');
const { User, Goal, Transaction, Streak, UserMilestone } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../services/auditService');

function maskPhone(phone) {
  if (!phone) return '';
  if (phone.length <= 6) return 'XXXXXX';
  return `${phone.slice(0, 5)}XXXX${phone.slice(-2)}`;
}

function maskEmail(email) {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

async function listUsers(req, res, next) {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    const q = (req.query.q || '').trim();
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (q) {
      const orClauses = [
        { phone: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      ];
      if (mongoose.isValidObjectId(q)) {
        orClauses.push({ _id: new mongoose.Types.ObjectId(q) });
      }
      filter.$or = orClauses;
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);
    const [streaks, txAgg] = await Promise.all([
      Streak.find({ userId: { $in: userIds } }).lean(),
      Transaction.aggregate([
        { $match: { userId: { $in: userIds }, status: 'completed' } },
        {
          $group: {
            _id: '$userId',
            totalSaved: {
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
      ]),
    ]);

    const streakMap = new Map(streaks.map((s) => [s.userId.toString(), s]));
    const savedMap = new Map(txAgg.map((t) => [t._id.toString(), t.totalSaved]));

    res.json({
      users: users.map((u) => {
        const id = u._id.toString();
        const streak = streakMap.get(id);
        return {
          id,
          name: u.name,
          phone: maskPhone(u.phone),
          email: maskEmail(u.email),
          kycStatus: u.kycStatus,
          status: u.status || 'active',
          suspendedReason: u.suspendedReason || '',
          currentStreak: streak?.currentStreak || 0,
          totalSaved: Math.max(0, savedMap.get(id) || 0),
          createdAt: u.createdAt,
        };
      }),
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

async function getUserDetail(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid user ID', 400, 'INVALID_USER_ID');
    }

    const user = await User.findById(id).lean();
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const [goals, transactions, streak, userMilestones] = await Promise.all([
      Goal.find({ userId: id }).sort({ createdAt: -1 }).lean(),
      Transaction.find({ userId: id })
        .sort({ createdAt: -1 })
        .limit(100)
        .populate('goalId', 'title')
        .lean(),
      Streak.findOne({ userId: id }).lean(),
      UserMilestone.find({ userId: id })
        .sort({ achievedAt: -1 })
        .populate('milestoneId', 'title badge rewardType')
        .lean(),
    ]);

    const timeline = [
      {
        kind: 'signup',
        title: 'User signed up',
        detail: `Phone ${maskPhone(user.phone)}`,
        timestamp: user.createdAt,
      },
      ...goals.map((g) => ({
        kind: 'goal',
        title: `Created goal: ${g.title}`,
        detail: `Target ₹${g.targetAmount} (${g.status})`,
        timestamp: g.createdAt,
      })),
      ...transactions.map((tx) => ({
        kind: 'transaction',
        title: `${tx.type} ₹${tx.amount} (${tx.status})`,
        detail: tx.goalId?.title ? `Goal: ${tx.goalId.title}` : 'General savings',
        timestamp: tx.createdAt,
      })),
      ...userMilestones.map((um) => ({
        kind: 'milestone',
        title: `Unlocked ${um.milestoneId?.title || um.code}`,
        detail: `${um.milestoneId?.badge || '🏆'} ${um.code}`,
        timestamp: um.achievedAt,
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        phone: maskPhone(user.phone),
        email: maskEmail(user.email),
        masked: true,
        language: user.language || 'en',
        kycStatus: user.kycStatus,
        status: user.status || 'active',
        suspendedReason: user.suspendedReason || '',
        suspendedAt: user.suspendedAt || null,
        consents: user.consents || [],
        createdAt: user.createdAt,
      },
      streak: streak || { currentStreak: 0, longestStreak: 0, lastSavedDate: null, freezeCount: 0 },
      goals: goals.map((g) => ({
        id: g._id.toString(),
        title: g.title,
        targetAmount: g.targetAmount,
        savedAmount: g.savedAmount,
        status: g.status,
        createdAt: g.createdAt,
      })),
      transactions: transactions.map((tx) => ({
        id: tx._id.toString(),
        amount: tx.amount,
        type: tx.type,
        status: tx.status,
        goalTitle: tx.goalId?.title || null,
        createdAt: tx.createdAt,
      })),
      milestones: userMilestones.map((um) => ({
        code: um.code,
        title: um.milestoneId?.title || um.code,
        badge: um.milestoneId?.badge || '🏆',
        achievedAt: um.achievedAt,
      })),
      timeline,
    });
  } catch (err) {
    next(err);
  }
}

async function unmaskUserPii(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid user ID', 400, 'INVALID_USER_ID');
    }

    const reason = (req.body.reason || '').trim();
    if (reason.length < 3) {
      throw new AppError('Reason is required to unmask user PII', 400, 'REASON_REQUIRED');
    }

    const user = await User.findById(id).select('phone email').lean();
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'USER_UNMASKED',
      targetType: 'user',
      targetId: id,
      details: { reason },
    });

    res.json({
      id,
      phone: user.phone,
      email: user.email || null,
    });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid user ID', 400, 'INVALID_USER_ID');
    }

    const { status, reason } = req.body;
    if (status === 'suspended' && (!reason || !reason.trim())) {
      throw new AppError('Reason is required when suspending a user', 400, 'REASON_REQUIRED');
    }

    const user = await User.findById(id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    user.status = status;
    if (status === 'suspended') {
      user.suspendedReason = reason.trim();
      user.suspendedAt = new Date();
      user.refreshTokenHash = null;
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    } else {
      user.suspendedReason = '';
      user.suspendedAt = null;
    }
    await user.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      targetType: 'user',
      targetId: user._id.toString(),
      details: { phone: maskPhone(user.phone), reason: reason || '' },
    });

    res.json({
      user: {
        id: user._id.toString(),
        status: user.status,
        suspendedReason: user.suspendedReason,
        suspendedAt: user.suspendedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listUsers, getUserDetail, unmaskUserPii, updateUserStatus, maskPhone };
