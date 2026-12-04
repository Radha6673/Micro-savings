const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    badge: {
      type: String,
      default: '🏆',
    },
    rule: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    rewardType: {
      type: String,
      enum: ['badge', 'bonus', 'level'],
      default: 'badge',
    },
    rewardAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    freezeTokens: {
      type: Number,
      default: 0,
      min: 0,
    },
    rewardBudget: {
      type: Number,
      default: 0,
      min: 0,
    },
    rewardSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Milestone', milestoneSchema);
