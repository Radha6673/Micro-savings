const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { AppError } = require('./errorHandler');

async function authenticateToken(token) {
  const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  const user = await User.findById(payload.sub)
    .select('status tokenVersion')
    .lean();

  if (!user || user.status === 'suspended' || user.status === 'deleted') {
    throw new AppError('Account is not active', 403, 'ACCOUNT_SUSPENDED');
  }

  if (
    payload.tv !== undefined &&
    Number(user.tokenVersion || 0) !== Number(payload.tv)
  ) {
    throw new AppError('Session has been revoked', 401, 'TOKEN_INVALID');
  }

  return {
    id: payload.sub,
    phone: payload.phone,
  };
}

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
    req.user = await authenticateToken(token);
    return next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID'));
  }
}

async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return next();
  }
  try {
    req.user = await authenticateToken(token);
  } catch {
    req.user = null;
  }
  return next();
}

module.exports = { requireAuth, optionalAuth };
