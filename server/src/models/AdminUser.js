const mongoose = require('mongoose');

const ADMIN_ROLES = ['super_admin', 'ops', 'support', 'content', 'compliance', 'finance'];

const adminUserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ADMIN_ROLES,
      default: 'support',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    totpSecret: {
      type: String,
      default: null,
      select: false,
    },
    pendingTotpSecret: {
      type: String,
      default: null,
      select: false,
    },
    sessionTimeoutMinutes: {
      type: Number,
      default: 30,
      min: 5,
      max: 480,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminUser', adminUserSchema);
module.exports.ADMIN_ROLES = ADMIN_ROLES;
