const mongoose = require('mongoose');
const { User, ContentItem, UserNotification } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { serializeUser } = require('./authController');
const { normalizeIndianPhone } = require('../utils/crypto');
const { trackEvent } = require('../services/analyticsService');
const { isFirebaseConfigured } = require('../services/firebaseAdmin');
const { sendNotification } = require('../services/notificationService');

async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    if (req.body.name !== undefined) user.name = req.body.name;
    if (req.body.phone !== undefined) {
      const normalized = normalizeIndianPhone(req.body.phone);
      if (!normalized) {
        throw new AppError('Please provide a valid Indian mobile number', 400, 'INVALID_PHONE');
      }
      const existing = await User.findOne({ phone: normalized, _id: { $ne: user._id } }).select('_id');
      if (existing) {
        throw new AppError('Mobile number is already linked to another account', 409, 'PHONE_ALREADY_IN_USE');
      }
      user.phone = normalized;
    }
    if (req.body.language !== undefined) user.language = req.body.language;
    if (req.body.reminder !== undefined) {
      user.reminder = {
        time: req.body.reminder.time ?? user.reminder?.time ?? '20:00',
        enabled: req.body.reminder.enabled ?? user.reminder?.enabled ?? true,
        categories: {
          transactional: true,
          reminders:
            req.body.reminder.categories?.reminders ??
            user.reminder?.categories?.reminders ??
            true,
          promotional:
            req.body.reminder.categories?.promotional ??
            user.reminder?.categories?.promotional ??
            true,
        },
      };
    }

    await user.save();
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function getConsents(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('consents').lean();
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    res.json({ consents: user.consents || [] });
  } catch (err) {
    next(err);
  }
}

async function updateConsent(req, res, next) {
  try {
    const { type, granted, version = '1.0' } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const now = new Date();
    const existing = user.consents.find((c) => c.type === type);
    if (existing) {
      if (granted) {
        existing.grantedAt = now;
        existing.withdrawnAt = null;
        existing.version = version;
        existing.ip = req.ip || '';
      } else {
        existing.withdrawnAt = now;
      }
    } else {
      user.consents.push({
        type,
        version,
        grantedAt: granted ? now : null,
        withdrawnAt: granted ? null : now,
        ip: req.ip || '',
      });
    }

    await user.save();
    res.json({ consents: user.consents });
  } catch (err) {
    next(err);
  }
}

async function listPublicHelpArticles(req, res, next) {
  try {
    const filter = { isPublished: true };
    if (req.query.type) {
      filter.type = req.query.type;
    }
    const items = await ContentItem.find(filter)
      .sort({ type: 1, sortOrder: 1, updatedAt: -1 })
      .select('type slug title body version updatedAt')
      .lean();

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function listMyNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      UserNotification.find({ userId: req.user.id })
        .sort({ sentAt: -1 })
        .limit(30)
        .lean(),
      UserNotification.countDocuments({ userId: req.user.id, readAt: null }),
    ]);

    res.json({
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        code: n.code,
        category: n.category,
        title: n.title,
        body: n.body,
        readAt: n.readAt,
        sentAt: n.sentAt,
      })),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid notification ID', 400, 'INVALID_NOTIFICATION_ID');
    }

    const updated = await UserNotification.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!updated) {
      throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
    }
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await UserNotification.updateMany(
      { userId: req.user.id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}

async function getPushStatus(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('+fcmTokens').lean();
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    res.json({
      pushConfigured: isFirebaseConfigured(),
      registeredDevices: (user.fcmTokens || []).length,
    });
  } catch (err) {
    next(err);
  }
}

async function registerPushToken(req, res, next) {
  try {
    const { token, platform = 'web' } = req.body;
    const user = await User.findById(req.user.id).select('+fcmTokens consents');
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const now = new Date();
    const filtered = (user.fcmTokens || []).filter((item) => item.token !== token);
    filtered.unshift({ token, platform, updatedAt: now });
    user.fcmTokens = filtered.slice(0, 5);

    const notifConsent = user.consents.find((c) => c.type === 'notifications');
    if (notifConsent) {
      notifConsent.grantedAt = now;
      notifConsent.withdrawnAt = null;
      notifConsent.ip = req.ip || '';
    } else {
      user.consents.push({
        type: 'notifications',
        version: '1.0',
        grantedAt: now,
        withdrawnAt: null,
        ip: req.ip || '',
      });
    }

    await user.save();

    res.status(201).json({
      registered: true,
      registeredDevices: user.fcmTokens.length,
    });
  } catch (err) {
    next(err);
  }
}

async function unregisterPushToken(req, res, next) {
  try {
    const token = req.body?.token;
    if (token) {
      await User.updateOne(
        { _id: req.user.id },
        { $pull: { fcmTokens: { token } } }
      );
    } else {
      await User.updateOne({ _id: req.user.id }, { $set: { fcmTokens: [] } });
    }

    const user = await User.findById(req.user.id).select('+fcmTokens').lean();
    res.json({
      unregistered: true,
      registeredDevices: (user?.fcmTokens || []).length,
    });
  } catch (err) {
    next(err);
  }
}

async function sendTestPush(req, res, next) {
  try {
    const result = await sendNotification(req.user.id, {
      category: 'transactional',
      code: 'TEST_PUSH',
      title: 'MicroSave Reminders Active!',
      body: 'Nice! You will now receive gentle saving nudges and milestone alerts.',
      data: { url: '/save' },
    });

    res.json({
      sent: true,
      pushSentCount: result.pushSentCount || 0,
      notificationId: result.notificationId || null,
    });
  } catch (err) {
    next(err);
  }
}

async function recordAnalyticsEvent(req, res, next) {
  try {
    await trackEvent({
      userId: req.user.id,
      eventName: req.body.eventName,
      sessionId: req.body.sessionId || '',
      platform: req.body.platform || 'web',
      language: req.body.language || 'en',
      properties: req.body.properties || {},
    });
    res.status(201).json({ recorded: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  getConsents,
  updateConsent,
  listPublicHelpArticles,
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getPushStatus,
  registerPushToken,
  unregisterPushToken,
  sendTestPush,
  recordAnalyticsEvent,
};
