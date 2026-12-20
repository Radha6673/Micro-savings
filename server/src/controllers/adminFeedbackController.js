const mongoose = require('mongoose');
const { Feedback } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../services/auditService');
const { sendNotification } = require('../services/notificationService');

function maskPhone(phone) {
  if (!phone) return '';
  if (phone.length <= 6) return 'XXXXXX';
  return `${phone.slice(0, 5)}XXXX${phone.slice(-2)}`;
}

async function listFeedback(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const filter = {};

    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;

    const [items, total, statsAgg] = await Promise.all([
      Feedback.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'name phone')
        .populate('resolvedBy', 'name email')
        .lean(),
      Feedback.countDocuments(filter),
      Feedback.aggregate([
        {
          $group: {
            _id: null,
            totalAll: { $sum: 1 },
            newCount: { $sum: { $cond: [{ $eq: ['$status', 'new'] }, 1, 0] } },
            inReviewCount: { $sum: { $cond: [{ $eq: ['$status', 'in_review'] }, 1, 0] } },
            resolvedCount: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
            avgRating: { $avg: '$rating' },
          },
        },
      ]),
    ]);

    const summary = statsAgg[0] || {
      totalAll: 0,
      newCount: 0,
      inReviewCount: 0,
      resolvedCount: 0,
      avgRating: null,
    };

    res.json({
      feedback: items.map((item) => ({
        id: item._id.toString(),
        userName: item.userId?.name || null,
        userPhone: item.userId?.phone ? maskPhone(item.userId.phone) : null,
        contactEmail: item.contactEmail || null,
        category: item.category,
        rating: item.rating,
        npsScore: item.npsScore,
        message: item.message,
        page: item.page,
        platform: item.platform,
        status: item.status,
        adminNote: item.adminNote || '',
        resolvedByEmail: item.resolvedBy?.email || null,
        resolvedAt: item.resolvedAt,
        createdAt: item.createdAt,
      })),
      summary: {
        totalAll: summary.totalAll,
        newCount: summary.newCount,
        inReviewCount: summary.inReviewCount,
        resolvedCount: summary.resolvedCount,
        avgRating: summary.avgRating
          ? Math.round(summary.avgRating * 10) / 10
          : null,
      },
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

async function updateFeedback(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid feedback ID', 400, 'INVALID_FEEDBACK_ID');
    }

    const item = await Feedback.findById(id);
    if (!item) {
      throw new AppError('Feedback not found', 404, 'FEEDBACK_NOT_FOUND');
    }

    const previousStatus = item.status;
    if (req.body.status !== undefined) {
      item.status = req.body.status;
      if (req.body.status === 'resolved' || req.body.status === 'closed') {
        item.resolvedBy = req.admin.id;
        item.resolvedAt = new Date();
      }
    }
    if (req.body.adminNote !== undefined) {
      item.adminNote = req.body.adminNote.trim();
    }

    await item.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'FEEDBACK_UPDATED',
      targetType: 'feedback',
      targetId: item._id.toString(),
      details: {
        previousStatus,
        newStatus: item.status,
        hasAdminNote: Boolean(item.adminNote),
      },
    });

    if (
      item.userId &&
      previousStatus !== 'resolved' &&
      item.status === 'resolved'
    ) {
      await sendNotification(item.userId, {
        category: 'transactional',
        code: 'FEEDBACK_RESOLVED',
        title: 'Thank you — your feedback was reviewed!',
        body: item.adminNote
          ? `Team update: ${item.adminNote}`
          : 'Our team reviewed and resolved your feedback. Thanks for helping improve MicroSave!',
        data: { feedbackId: item._id.toString() },
      });
    }

    res.json({
      feedback: {
        id: item._id.toString(),
        status: item.status,
        adminNote: item.adminNote,
        resolvedAt: item.resolvedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listFeedback, updateFeedback };
