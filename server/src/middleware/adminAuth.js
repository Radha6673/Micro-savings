const { AdminUser } = require('../models');
const { AppError } = require('./errorHandler');
const { verifyAdminSessionToken } = require('../utils/tokens');

async function requireAdminAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Admin authorization token required', 401, 'ADMIN_UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Admin authorization token required', 401, 'ADMIN_UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAdminSessionToken(token);
    } catch {
      throw new AppError('Admin session expired or invalid', 401, 'ADMIN_SESSION_EXPIRED');
    }

    const admin = await AdminUser.findById(payload.sub);
    if (!admin || !admin.isActive) {
      throw new AppError('Admin account is inactive or not found', 401, 'ADMIN_UNAUTHORIZED');
    }

    if (!admin.twoFactorEnabled) {
      throw new AppError('Google Authenticator 2FA setup is required', 403, 'ADMIN_2FA_REQUIRED');
    }

    req.admin = {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      sessionTimeoutMinutes: admin.sessionTimeoutMinutes,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(new AppError('Admin authentication required', 401, 'ADMIN_UNAUTHORIZED'));
    }
    if (req.admin.role === 'super_admin' || allowedRoles.includes(req.admin.role)) {
      return next();
    }
    return next(
      new AppError(
        `Role '${req.admin.role}' does not have permission for this action`,
        403,
        'ADMIN_FORBIDDEN'
      )
    );
  };
}

module.exports = { requireAdminAuth, requireRole };
