const mongoose = require('mongoose');
const {
  NotificationTemplate,
  NotificationLog,
  User,
  Streak,
} = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { sendNotification } = require('../services/notificationService');
const { recordAuditLog } = require('../services/auditService');

async function countSegmentRecipients(segment) {
  if (segment === 'all') {
    return User.countDocuments({ status: 'active' });
  }
  if (segment === 'active') {
    return User.countDocuments({ status: 'active' });
  }
  if (segment === 'streak_active') {
    return Streak.countDocuments({ currentStreak: { $gt: 0 } });
  }
  if (segment === 'inactive_3d') {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    return Streak.countDocuments({
      $or: [{ lastSavedDate: null }, { lastSavedDate: { $lt: threeDaysAgo } }],
    });
  }
  return 0;
}

async function listNotifications(_req, res, next) {
  try {
    const [templates, logs] = await Promise.all([
      NotificationTemplate.find({}).sort({ createdAt: -1 }).lean(),
      NotificationLog.find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('triggeredBy', 'name email')
        .lean(),
    ]);

    res.json({
      templates: templates.map((t) => ({
        id: t._id.toString(),
        code: t.code,
        titleEn: t.titleEn,
        titleHi: t.titleHi,
        bodyEn: t.bodyEn,
        bodyHi: t.bodyHi,
        channel: t.channel,
        segment: t.segment,
        isActive: t.isActive,
        createdAt: t.createdAt,
      })),
      logs: logs.map((l) => ({
        id: l._id.toString(),
        templateCode: l.templateCode,
        language: l.language,
        segment: l.segment,
        recipientCount: l.recipientCount,
        deliveredCount: l.deliveredCount,
        failedCount: l.failedCount,
        status: l.status,
        scheduledFor: l.scheduledFor,
        sentAt: l.sentAt,
        triggeredByEmail: l.triggeredBy?.email || null,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createTemplate(req, res, next) {
  try {
    const code = req.body.code.toUpperCase().trim();
    const existing = await NotificationTemplate.findOne({ code });
    if (existing) {
      throw new AppError('Template code already exists', 409, 'TEMPLATE_EXISTS');
    }

    const template = await NotificationTemplate.create({
      ...req.body,
      code,
      createdBy: req.admin.id,
    });

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'NOTIFICATION_TEMPLATE_CREATED',
      targetType: 'notification',
      targetId: template._id.toString(),
      details: { code: template.code, segment: template.segment },
    });

    res.status(201).json({
      template: {
        id: template._id.toString(),
        code: template.code,
        titleEn: template.titleEn,
        titleHi: template.titleHi,
        bodyEn: template.bodyEn,
        bodyHi: template.bodyHi,
        channel: template.channel,
        segment: template.segment,
        isActive: template.isActive,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateTemplate(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid template ID', 400, 'INVALID_TEMPLATE_ID');
    }

    const template = await NotificationTemplate.findById(id);
    if (!template) {
      throw new AppError('Template not found', 404, 'TEMPLATE_NOT_FOUND');
    }

    const fields = [
      'titleEn',
      'titleHi',
      'bodyEn',
      'bodyHi',
      'channel',
      'segment',
      'isActive',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) template[f] = req.body[f];
    }
    await template.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'NOTIFICATION_TEMPLATE_UPDATED',
      targetType: 'notification',
      targetId: template._id.toString(),
      details: { code: template.code, changes: req.body },
    });

    res.json({ template });
  } catch (err) {
    next(err);
  }
}

async function sendOrScheduleNotification(req, res, next) {
  try {
    const { templateId, language = 'en', scheduledFor } = req.body;
    if (!mongoose.isValidObjectId(templateId)) {
      throw new AppError('Invalid template ID', 400, 'INVALID_TEMPLATE_ID');
    }

    const template = await NotificationTemplate.findById(templateId);
    if (!template) {
      throw new AppError('Template not found', 404, 'TEMPLATE_NOT_FOUND');
    }
    if (!template.isActive) {
      throw new AppError('Template is disabled', 400, 'TEMPLATE_DISABLED');
    }

    const segment = req.body.segment || template.segment;
    const recipientCount = await countSegmentRecipients(segment);

    const isScheduled = scheduledFor && new Date(scheduledFor) > new Date();
    const title = language === 'hi' && template.titleHi ? template.titleHi : template.titleEn;
    const body = language === 'hi' && template.bodyHi ? template.bodyHi : template.bodyEn;

    if (!isScheduled) {
      await sendNotification(`segment:${segment}`, { title, body, data: { code: template.code } });
    }

    const log = await NotificationLog.create({
      templateId: template._id,
      templateCode: template.code,
      language,
      segment,
      recipientCount,
      deliveredCount: isScheduled ? 0 : recipientCount,
      failedCount: 0,
      status: isScheduled ? 'scheduled' : 'sent',
      scheduledFor: isScheduled ? new Date(scheduledFor) : null,
      sentAt: isScheduled ? null : new Date(),
      triggeredBy: req.admin.id,
    });

    await recordAuditLog({
      admin: req.admin,
      req,
      action: isScheduled ? 'NOTIFICATION_SCHEDULED' : 'NOTIFICATION_SENT',
      targetType: 'notification',
      targetId: log._id.toString(),
      details: { templateCode: template.code, language, segment, recipientCount },
    });

    res.status(201).json({ log });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listNotifications,
  createTemplate,
  updateTemplate,
  sendOrScheduleNotification,
};
