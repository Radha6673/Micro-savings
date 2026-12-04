const mongoose = require('mongoose');
const { AdminUser, AuditLog } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { hashPassword } = require('../utils/password');
const { serializeAdmin } = require('./adminAuthController');
const { recordAuditLog } = require('../services/auditService');

async function listAuditLogs(req, res, next) {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 30);
    const filter = {};

    if (req.query.action) filter.action = req.query.action;
    if (req.query.targetType) filter.targetType = req.query.targetType;
    if (req.query.adminEmail) {
      filter.adminEmail = {
        $regex: req.query.adminEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      logs: logs.map((l) => ({
        id: l._id.toString(),
        adminEmail: l.adminEmail,
        adminRole: l.adminRole,
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        details: l.details,
        ip: l.ip,
        createdAt: l.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function exportAuditLogs(req, res, next) {
  try {
    const filter = {};
    if (req.query.targetType) filter.targetType = req.query.targetType;
    const logs = await AuditLog.find(filter).sort({ createdAt: -1 }).limit(2000).lean();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'AUDIT_EXPORTED',
      targetType: 'audit',
      details: { rowCount: logs.length },
    });

    const header = 'Timestamp,Admin Email,Role,Action,Target Type,Target ID,IP,Details';
    const rows = logs.map((l) => {
      const details = JSON.stringify(l.details || {}).replace(/"/g, '""');
      return `"${l.createdAt.toISOString()}","${l.adminEmail}","${l.adminRole}","${l.action}","${l.targetType}","${l.targetId}","${l.ip || ''}","${details}"`;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="microsave-audit-logs.csv"');
    res.send([header, ...rows].join('\n'));
  } catch (err) {
    next(err);
  }
}

async function listAdmins(_req, res, next) {
  try {
    const admins = await AdminUser.find({}).sort({ createdAt: -1 });
    res.json({ admins: admins.map(serializeAdmin) });
  } catch (err) {
    next(err);
  }
}

async function createAdmin(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    const existing = await AdminUser.findOne({ email });
    if (existing) {
      throw new AppError('Admin with this email already exists', 409, 'ADMIN_EXISTS');
    }

    const admin = await AdminUser.create({
      name: req.body.name.trim(),
      email,
      passwordHash: hashPassword(req.body.password),
      role: req.body.role,
      sessionTimeoutMinutes: req.body.sessionTimeoutMinutes || 30,
      twoFactorEnabled: false,
      isActive: true,
    });

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'ADMIN_USER_CREATED',
      targetType: 'admin',
      targetId: admin._id.toString(),
      details: { email: admin.email, role: admin.role },
    });

    res.status(201).json({ admin: serializeAdmin(admin) });
  } catch (err) {
    next(err);
  }
}

async function updateAdmin(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid admin ID', 400, 'INVALID_ADMIN_ID');
    }

    const target = await AdminUser.findById(id);
    if (!target) {
      throw new AppError('Admin user not found', 404, 'ADMIN_NOT_FOUND');
    }

    if (id === req.admin.id && req.body.isActive === false) {
      throw new AppError('You cannot disable your own admin account', 400, 'SELF_DISABLE_BLOCKED');
    }

    if (req.body.role !== undefined) target.role = req.body.role;
    if (req.body.isActive !== undefined) target.isActive = req.body.isActive;
    if (req.body.sessionTimeoutMinutes !== undefined) {
      target.sessionTimeoutMinutes = req.body.sessionTimeoutMinutes;
    }
    if (req.body.resetTwoFactor === true) {
      target.twoFactorEnabled = false;
      target.totpSecret = null;
      target.pendingTotpSecret = null;
    }

    await target.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'ADMIN_USER_UPDATED',
      targetType: 'admin',
      targetId: target._id.toString(),
      details: { email: target.email, changes: req.body },
    });

    res.json({ admin: serializeAdmin(target) });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAuditLogs, exportAuditLogs, listAdmins, createAdmin, updateAdmin };
