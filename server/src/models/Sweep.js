const mongoose = require('mongoose');

const sweepSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    spendCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    trigger: {
      type: String,
      enum: ['auto_threshold', 'manual', 'weekly_cron'],
      default: 'manual',
    },
    mandateId: {
      type: String,
      trim: true,
      default: null,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'completed',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sweep', sweepSchema);
