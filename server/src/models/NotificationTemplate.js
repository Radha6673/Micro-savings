const mongoose = require('mongoose');

const notificationTemplateSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    titleEn: {
      type: String,
      required: true,
      trim: true,
    },
    titleHi: {
      type: String,
      default: '',
      trim: true,
    },
    bodyEn: {
      type: String,
      required: true,
    },
    bodyHi: {
      type: String,
      default: '',
    },
    channel: {
      type: String,
      enum: ['push', 'sms', 'both'],
      default: 'push',
    },
    segment: {
      type: String,
      enum: ['all', 'active', 'inactive_3d', 'streak_active'],
      default: 'all',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NotificationTemplate', notificationTemplateSchema);
