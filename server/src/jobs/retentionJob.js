const { Otp } = require('../models');

async function runDataRetention(now = new Date()) {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const result = await Otp.deleteMany({
    $or: [
      { expiresAt: { $lt: cutoff } },
      { used: true, updatedAt: { $lt: cutoff } },
    ],
  });

  return { deletedOtps: result.deletedCount || 0 };
}

module.exports = { runDataRetention };
