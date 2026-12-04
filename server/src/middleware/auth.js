const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { AppError } = require('./errorHandler');

async function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authorization token required', 401, 'UNAUTHORIZED'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError('Authorization token required', 401, 'UNAUTHORIZED'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(payload.sub)
      .select('status tokenVersion')
      .lean();

    if (!user || user.status === 'suspended' || user.status === 'deleted') {
      return next(new AppError('Account is not active', 403, 'ACCOUNT_SUSPENDED'));
    }

    if (
      payload.tv !== undefined &&
      Number(user.tokenVersion || 0) !== Number(payload.tv)
    ) {
      return next(new AppError('Session has been revoked', 401, 'TOKEN_INVALID'));
    }

    req.user = {
      id: payload.sub,
      phone: payload.phone,
    };
    return next();
  } catch {
    return next(new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID'));
  }
}

module.exports = { requireAuth };
