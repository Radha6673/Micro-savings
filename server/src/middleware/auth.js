const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

function requireAuth(req, _res, next) {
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
