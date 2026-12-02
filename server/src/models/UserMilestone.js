const mongoose = require('mongoose');

const userMilestoneSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Milestone',
      required: true,
    },
    code: {
      type: String,
      required: true,
    },
    achievedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

userMilestoneSchema.index({ userId: 1, milestoneId: 1 }, { unique: true });

module.exports = mongoose.model('UserMilestone', userMilestoneSchema);
