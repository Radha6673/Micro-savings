const QRCode = require('qrcode');
const { AdminUser } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { verifyPassword } = require('../utils/password');
const {
  generateTotpSecret,
  verifyTotp,
  buildOtpAuthUri,
} = require('../utils/totp');
const {
  signAdminTempToken,
  verifyAdminTempToken,
  signAdminSessionToken,
} = require('../utils/tokens');
const { recordAuditLog } = require('../services/auditService');
const { ensureAdminDefaults } = require('../services/adminBootstrap');

function serializeAdmin(admin) {
  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    isActive: admin.isActive,
    twoFactorEnabled: admin.twoFactorEnabled,
    sessionTimeoutMinutes: admin.sessionTimeoutMinutes,
    lastLoginAt: admin.lastLoginAt || null,
    createdAt: admin.createdAt,
  };
}

async function login(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    const admin = await AdminUser.findOne({ email }).select(
      '+passwordHash +totpSecret +pendingTotpSecret'
    );

    if (!admin || !verifyPassword(req.body.password, admin.passwordHash)) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!admin.isActive) {
      throw new AppError('Admin account is disabled', 403, 'ADMIN_DISABLED');
    }

    if (!admin.twoFactorEnabled) {
      const secret = admin.pendingTotpSecret || generateTotpSecret();
      admin.pendingTotpSecret = secret;
      await admin.save();

      const otpAuthUri = buildOtpAuthUri({ email: admin.email, secret });
      const qrDataUrl = await QRCode.toDataURL(otpAuthUri);
      const tempToken = signAdminTempToken(admin, '2fa_setup');

      return res.json({
        status: '2FA_SETUP_REQUIRED',
        tempToken,
        qrDataUrl,
        manualSecret: secret,
        otpAuthUri,
        admin: serializeAdmin(admin),
      });
    }

    const tempToken = signAdminTempToken(admin, '2fa_verify');
    return res.json({
      status: '2FA_REQUIRED',
      tempToken,
      admin: serializeAdmin(admin),
    });
  } catch (err) {
    return next(err);
  }
}

async function confirmTwoFactorSetup(req, res, next) {
  try {
    let payload;
    try {
      payload = verifyAdminTempToken(req.body.tempToken);
    } catch {
      throw new AppError('Setup session expired. Please login again.', 401, 'TEMP_TOKEN_INVALID');
    }

    if (payload.purpose !== '2fa_setup') {
      throw new AppError('Invalid token purpose', 400, 'INVALID_TOKEN_PURPOSE');
    }

    const admin = await AdminUser.findById(payload.sub).select('+pendingTotpSecret');
    if (!admin || !admin.isActive || !admin.pendingTotpSecret) {
      throw new AppError('2FA setup not initialized', 400, 'TWO_FACTOR_NOT_PENDING');
    }

    if (!verifyTotp(admin.pendingTotpSecret, req.body.code)) {
      throw new AppError('Invalid Google Authenticator code', 401, 'INVALID_TOTP_CODE');
    }

    admin.totpSecret = admin.pendingTotpSecret;
    admin.pendingTotpSecret = null;
    admin.twoFactorEnabled = true;
    admin.lastLoginAt = new Date();
    await admin.save();

    await recordAuditLog({
      admin,
      req,
      action: 'ADMIN_2FA_ENABLED',
      targetType: 'admin',
      targetId: admin._id.toString(),
    });

    const accessToken = signAdminSessionToken(admin);
    return res.json({
      accessToken,
      expiresInMinutes: admin.sessionTimeoutMinutes,
      admin: serializeAdmin(admin),
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyTwoFactorLogin(req, res, next) {
  try {
    let payload;
    try {
      payload = verifyAdminTempToken(req.body.tempToken);
    } catch {
      throw new AppError('2FA session expired. Please login again.', 401, 'TEMP_TOKEN_INVALID');
    }

    if (payload.purpose !== '2fa_verify') {
      throw new AppError('Invalid token purpose', 400, 'INVALID_TOKEN_PURPOSE');
    }

    const admin = await AdminUser.findById(payload.sub).select('+totpSecret');
    if (!admin || !admin.isActive || !admin.totpSecret) {
      throw new AppError('Admin 2FA not configured', 401, 'ADMIN_UNAUTHORIZED');
    }

    if (!verifyTotp(admin.totpSecret, req.body.code)) {
      throw new AppError('Invalid Google Authenticator code', 401, 'INVALID_TOTP_CODE');
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    await recordAuditLog({
      admin,
      req,
      action: 'ADMIN_LOGIN',
      targetType: 'auth',
      targetId: admin._id.toString(),
    });

    const accessToken = signAdminSessionToken(admin);
    return res.json({
      accessToken,
      expiresInMinutes: admin.sessionTimeoutMinutes,
      admin: serializeAdmin(admin),
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const admin = await AdminUser.findById(req.admin.id);
    if (!admin) {
      throw new AppError('Admin not found', 404, 'ADMIN_NOT_FOUND');
    }
    res.json({ admin: serializeAdmin(admin) });
  } catch (err) {
    next(err);
  }
}

async function refreshSession(req, res, next) {
  try {
    const admin = await AdminUser.findById(req.admin.id);
    if (!admin || !admin.isActive) {
      throw new AppError('Admin not found or disabled', 401, 'ADMIN_UNAUTHORIZED');
    }
    const accessToken = signAdminSessionToken(admin);
    res.json({
      accessToken,
      expiresInMinutes: admin.sessionTimeoutMinutes,
      admin: serializeAdmin(admin),
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'ADMIN_LOGOUT',
      targetType: 'auth',
      targetId: req.admin.id,
    });
    res.json({ message: 'Admin logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function devDemoLogin(req, res, next) {
  try {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_DEMO_LOGIN !== 'true'
    ) {
      throw new AppError('Demo login is disabled in production', 404, 'NOT_FOUND');
    }

    await ensureAdminDefaults();
    const admin = await AdminUser.findOne({ role: 'super_admin', isActive: true }).select(
      '+totpSecret'
    );
    if (!admin) {
      throw new AppError('No active Super Admin found', 404, 'ADMIN_NOT_FOUND');
    }

    if (!admin.twoFactorEnabled || !admin.totpSecret) {
      admin.totpSecret = admin.totpSecret || generateTotpSecret();
      admin.twoFactorEnabled = true;
    }
    admin.lastLoginAt = new Date();
    await admin.save();

    await recordAuditLog({
      admin,
      req,
      action: 'ADMIN_DEV_DEMO_LOGIN',
      targetType: 'auth',
      targetId: admin._id.toString(),
    });

    const accessToken = signAdminSessionToken(admin);
    return res.json({
      accessToken,
      expiresInMinutes: admin.sessionTimeoutMinutes,
      admin: serializeAdmin(admin),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  serializeAdmin,
  login,
  confirmTwoFactorSetup,
  verifyTwoFactorLogin,
  me,
  refreshSession,
  logout,
  devDemoLogin,
};
