const { AnalyticsEvent } = require('../models');
const { sha256 } = require('../utils/crypto');

function hashUserId(userId) {
  const salt = process.env.ANALYTICS_SALT || 'microsave_analytics';
  return sha256(`${salt}:${String(userId)}`);
}

async function trackEvent({
  userId,
  eventName,
  sessionId = '',
  platform = 'web',
  language = 'en',
  properties = {},
}) {
  try {
    await AnalyticsEvent.create({
      userHash: hashUserId(userId || 'anonymous'),
      sessionId,
      eventName,
      platform,
      language,
      properties,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Analytics] Failed to record event:', err.message);
    }
  }
}

module.exports = { trackEvent, hashUserId };
