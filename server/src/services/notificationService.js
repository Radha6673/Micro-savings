const mongoose = require('mongoose');
const { User, UserNotification, AppConfig } = require('../models');
const firebaseAdmin = require('./firebaseAdmin');

const IST_HOUR_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  hour12: false,
});

function isIstQuietHours(now = new Date()) {
  const hour = Number(IST_HOUR_FORMATTER.format(now));
  return hour >= 22 || hour < 7;
}

async function sendNotification(userId, payload) {
  const category = payload.category || 'motivational';
  const code = payload.code || payload.data?.code || 'GENERAL';
  const now = payload.now || new Date();

  const isObjectUser = mongoose.isValidObjectId(userId);
  if (!isObjectUser) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Notification] target=${userId} title="${payload.title}" body="${payload.body}"`);
    }
    return { delivered: true, channel: 'mock' };
  }

  if (category === 'reminder' || category === 'motivational') {
    const config = await AppConfig.findOne({ key: 'global' }).lean();
    if (config && config.remindersEnabled === false && category === 'reminder') {
      return { delivered: false, skippedReason: 'REMINDERS_DISABLED_GLOBALLY' };
    }

    const user = await User.findById(userId).select('reminder status').lean();
    if (!user || user.status !== 'active') {
      return { delivered: false, skippedReason: 'USER_INACTIVE' };
    }

    if (category === 'reminder') {
      if (user.reminder?.enabled === false || user.reminder?.categories?.reminders === false) {
        return { delivered: false, skippedReason: 'USER_OPTED_OUT' };
      }
      if (isIstQuietHours(now)) {
        return { delivered: false, skippedReason: 'QUIET_HOURS' };
      }
    }
  }

  const record = await UserNotification.create({
    userId,
    code,
    category,
    channel: payload.channel || 'in_app',
    title: payload.title,
    body: payload.body,
    data: payload.data || {},
    sentAt: now,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`[Notification] user=${userId} code=${code} title="${payload.title}"`);
  }

  let pushResult = null;
  if (firebaseAdmin.isFirebaseConfigured()) {
    try {
      const pushUser = await User.findById(userId)
        .select('consents +fcmTokens')
        .lean();
      const notifConsent = (pushUser?.consents || []).find(
        (c) => c.type === 'notifications'
      );
      const consentWithdrawn = Boolean(notifConsent && notifConsent.withdrawnAt);
      const tokens = (pushUser?.fcmTokens || []).map((item) => item.token);

      if (!consentWithdrawn && tokens.length > 0) {
        pushResult = await firebaseAdmin.sendPushToTokens(tokens, {
          title: payload.title,
          body: payload.body,
          data: { code, category, ...(payload.data || {}) },
        });

        if (pushResult.invalidTokens?.length > 0) {
          await User.updateOne(
            { _id: userId },
            { $pull: { fcmTokens: { token: { $in: pushResult.invalidTokens } } } }
          );
        }
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[FCM Push Error]', err.message);
      }
    }
  }

  return {
    delivered: true,
    notificationId: record._id.toString(),
    pushSentCount: pushResult?.sentCount || 0,
  };
}

module.exports = { sendNotification, isIstQuietHours };
