const mongoose = require('mongoose');

const recentSpendSchema = new mongoose.Schema(
  {
    merchant: {
      type: String,
      trim: true,
      default: 'Everyday Spend',
    },
    spendAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    roundupAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    swept: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const pendingRoundupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    roundTo: {
      type: Number,
      enum: [10, 50, 100],
      default: 10,
    },
    sweepThreshold: {
      type: Number,
      min: 10,
      max: 5000,
      default: 100,
    },
    autoSweep: {
      type: Boolean,
      default: true,
    },
    defaultGoalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    pendingAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    pendingCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    lastSweptAt: {
      type: Date,
      default: null,
    },
    recentSpends: {
      type: [recentSpendSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PendingRoundup', pendingRoundupSchema);
