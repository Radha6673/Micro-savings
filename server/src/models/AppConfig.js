const mongoose = require('mongoose');

const appConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    minSaveAmount: {
      type: Number,
      default: 10,
      min: 1,
    },
    maxSaveAmount: {
      type: Number,
      default: 100000,
      min: 1,
    },
    roundupThreshold: {
      type: Number,
      default: 100,
      min: 10,
    },
    remindersEnabled: {
      type: Boolean,
      default: true,
    },
    streakFreezeEnabled: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AppConfig', appConfigSchema);
