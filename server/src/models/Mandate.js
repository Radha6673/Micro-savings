const mongoose = require('mongoose');

const mandateSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mandateId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    provider: {
      type: String,
      enum: ['simulated', 'razorpay'],
      default: 'simulated',
    },
    gatewayTokenId: {
      type: String,
      trim: true,
      default: null,
    },
    upiId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    maxAmount: {
      type: Number,
      required: true,
      min: 50,
      max: 15000,
    },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'as_presented'],
      default: 'weekly',
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending_auth', 'active', 'paused', 'cancelled', 'failed'],
      default: 'pending_auth',
      index: true,
    },
    consentedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    authorizedAt: {
      type: Date,
      default: null,
    },
    pausedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledReason: {
      type: String,
      trim: true,
      default: '',
    },
    lastDebitedAt: {
      type: Date,
      default: null,
    },
    totalDebited: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Mandate', mandateSchema);
