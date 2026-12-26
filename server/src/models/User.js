const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
    },
    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    authProvider: {
      type: String,
      enum: ['phone', 'google', 'email'],
      default: 'phone',
    },
    language: {
      type: String,
      enum: ['en', 'hi'],
      default: 'en',
    },
    kycStatus: {
      type: String,
      enum: ['not_started', 'pending', 'verified', 'rejected', 'expired'],
      default: 'not_started',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deleted'],
      default: 'active',
      index: true,
    },
    suspendedReason: {
      type: String,
      default: '',
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    consents: [
      {
        type: { type: String, required: true },
        version: { type: String, default: '1.0' },
        grantedAt: { type: Date, default: Date.now },
        withdrawnAt: { type: Date, default: null },
        ip: { type: String, default: '' },
      },
    ],
    reminder: {
      time: { type: String, default: '20:00' },
      enabled: { type: Boolean, default: true },
      categories: {
        transactional: { type: Boolean, default: true },
        reminders: { type: Boolean, default: true },
        promotional: { type: Boolean, default: true },
      },
    },
    otpLockedUntil: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    refreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fcmTokens: {
      type: [
        {
          token: { type: String, required: true, trim: true },
          platform: { type: String, default: 'web' },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
