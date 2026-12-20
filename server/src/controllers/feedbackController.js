const { Feedback, User } = require('../models');
const { verifyAccessToken } = require('../utils/tokens');
const { trackEvent } = require('../services/analyticsService');

function serializeFeedback(item) {
  return {
    id: item._id.toString(),
    category: item.category,
    rating: item.rating,
    npsScore: item.npsScore,
    message: item.message,
    page: item.page,
    platform: item.platform,
    status: item.status,
    adminNote: item.adminNote || '',
    resolvedAt: item.resolvedAt,
    createdAt: item.createdAt,
  };
}

async function resolveOptionalUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  try {
    const payload = verifyAccessToken(token);
    if (!payload?.sub) return null;
    const user = await User.findById(payload.sub).select('_id status').lean();
    if (!user || user.status !== 'active') return null;
    return user._id;
  } catch {
    return null;
  }
}

async function submitFeedback(req, res, next) {
  try {
    const userId = await resolveOptionalUser(req);
    const {
      category = 'general',
      rating = null,
      npsScore = null,
      message,
      contactEmail = '',
      page = '/help',
      platform = 'web',
    } = req.body;

    const feedback = await Feedback.create({
      userId,
      contactEmail: contactEmail.trim().toLowerCase(),
      category,
      rating,
      npsScore,
      message: message.trim(),
      page: page.trim() || '/help',
      platform,
    });

    await trackEvent({
      userId: userId || 'anonymous',
      eventName: 'feedback_submitted',
      platform,
      properties: { category, rating, npsScore },
    });

    res.status(201).json({
      message: 'Thank you for your feedback!',
      feedback: serializeFeedback(feedback),
    });
  } catch (err) {
    next(err);
  }
}

async function listMyFeedback(req, res, next) {
  try {
    const items = await Feedback.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.json({
      feedback: items.map(serializeFeedback),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  serializeFeedback,
  submitFeedback,
  listMyFeedback,
};
