const { AuditLog } = require('../models');

async function recordAuditLog({ admin, req, action, targetType, targetId = '', details = {} }) {
  try {
    await AuditLog.create({
      adminId: admin.id || admin._id,
      adminEmail: admin.email,
      adminRole: admin.role,
      action,
      targetType,
      targetId: String(targetId || ''),
      details,
      ip: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[AuditLog] Failed to record audit entry:', err.message);
    }
  }
}

module.exports = { recordAuditLog };
