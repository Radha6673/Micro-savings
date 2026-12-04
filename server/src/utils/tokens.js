const crypto = require('crypto');
const jwt = require('jsonwebtoken');

function getAdminSecret() {
  return process.env.JWT_ADMIN_SECRET || `${process.env.JWT_ACCESS_SECRET}_admin`;
}

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      phone: user.phone,
      tv: user.tokenVersion || 0,
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d' }
  );
}

function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

function signAdminTempToken(admin, purpose = '2fa_verify') {
  return jwt.sign(
    { sub: admin._id.toString(), type: 'admin_temp', purpose },
    getAdminSecret(),
    { expiresIn: '5m' }
  );
}

function verifyAdminTempToken(token) {
  const payload = jwt.verify(token, getAdminSecret());
  if (payload.type !== 'admin_temp') {
    throw new Error('Invalid temp token type');
  }
  return payload;
}

function signAdminSessionToken(admin) {
  const timeoutMinutes = admin.sessionTimeoutMinutes || 30;
  return jwt.sign(
    {
      sub: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      type: 'admin_session',
    },
    getAdminSecret(),
    { expiresIn: `${timeoutMinutes}m` }
  );
}

function verifyAdminSessionToken(token) {
  const payload = jwt.verify(token, getAdminSecret());
  if (payload.type !== 'admin_session') {
    throw new Error('Invalid admin token type');
  }
  return payload;
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  signAdminTempToken,
  verifyAdminTempToken,
  signAdminSessionToken,
  verifyAdminSessionToken,
};
