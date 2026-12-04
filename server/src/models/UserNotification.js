const mongoose = require('mongoose');

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;

const userNotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['transactional', 'reminder', 'motivational', 'compliance'],
      default: 'motivational',
    },
    channel: {
      type: String,
      enum: ['push', 'sms', 'in_app'],
      default: 'in_app',
    },
    title: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      required: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    readAt: {
      type: Date,
      default: null,
    },
    sentAt: {
      type: Date,
      default: Date.now,
      index: { expireAfterSeconds: NINETY_DAYS_SECONDS },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('UserNotification', userNotificationSchema);
