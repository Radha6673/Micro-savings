const mongoose = require('mongoose');

const analyticsEventSchema = new mongoose.Schema(
  {
    userHash: {
      type: String,
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      default: '',
    },
    eventName: {
      type: String,
      required: true,
      index: true,
    },
    platform: {
      type: String,
      default: 'web',
    },
    language: {
      type: String,
      default: 'en',
    },
    properties: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AnalyticsEvent', analyticsEventSchema);
