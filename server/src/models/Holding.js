const mongoose = require('mongoose');

const holdingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    asset: {
      type: String,
      enum: ['gold_mf', 'gold_digital'],
      required: true,
    },
    partner: {
      type: String,
      enum: ['sandbox_mf', 'sandbox_gold', 'cybrilla', 'safegold', 'mmtc_pamp'],
      required: true,
    },
    schemeName: {
      type: String,
      required: true,
      trim: true,
    },
    unitLabel: {
      type: String,
      enum: ['units', 'grams'],
      required: true,
    },
    units: {
      type: Number,
      default: 0,
      min: 0,
    },
    investedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    avgBuyPrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    riskDisclosedAt: {
      type: Date,
      default: null,
    },
    lastOrderId: {
      type: String,
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

holdingSchema.index({ userId: 1, asset: 1 }, { unique: true });

module.exports = mongoose.model('Holding', holdingSchema);
