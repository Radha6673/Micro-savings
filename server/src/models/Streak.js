const mongoose = require('mongoose');

const streakSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSavedDate: {
      type: Date,
      default: null,
    },
    freezeCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 2,
    },
    lastFreezeUsedAt: {
      type: Date,
      default: null,
    },
    streakBrokenAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Streak', streakSchema);
