const mongoose = require('mongoose');

const holdingOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    holdingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Holding',
      default: null,
    },
    asset: {
      type: String,
      enum: ['gold_mf', 'gold_digital'],
      required: true,
    },
    partner: {
      type: String,
      required: true,
    },
    side: {
      type: String,
      enum: ['buy', 'redeem'],
      required: true,
    },
    amountInr: {
      type: Number,
      required: true,
      min: 1,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    units: {
      type: Number,
      required: true,
      min: 0,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    partnerOrderId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'allotted', 'failed'],
      default: 'allotted',
      index: true,
    },
    reconciledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HoldingOrder', holdingOrderSchema);
