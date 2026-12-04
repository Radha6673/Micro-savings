const { User, ContentItem } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { serializeUser } = require('./authController');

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

module.exports = {
  getProfile,
  updateProfile,
  getConsents,
  updateConsent,
  listPublicHelpArticles,
};
