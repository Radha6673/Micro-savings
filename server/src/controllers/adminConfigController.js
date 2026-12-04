const { AppConfig } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../services/auditService');

async function getConfig(_req, res, next) {
  try {
    const config = await AppConfig.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { upsert: true, new: true }
    ).lean();

    res.json({ config });
  } catch (err) {
    next(err);
  }
}

async function updateConfig(req, res, next) {
  try {
    const current = await AppConfig.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { upsert: true, new: true }
    );

    const nextMin = req.body.minSaveAmount ?? current.minSaveAmount;
    const nextMax = req.body.maxSaveAmount ?? current.maxSaveAmount;
    if (nextMin > nextMax) {
      throw new AppError(
        'minSaveAmount cannot exceed maxSaveAmount',
        400,
        'INVALID_SAVE_LIMITS'
      );
    }

    const fields = [
      'minSaveAmount',
      'maxSaveAmount',
      'maxDailySaveAmount',
      'maxActiveGoals',
      'roundupThreshold',
      'remindersEnabled',
      'streakFreezeEnabled',
      'maintenanceMode',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) current[f] = req.body[f];
    }
    current.updatedBy = req.admin.id;
    await current.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'CONFIG_UPDATED',
      targetType: 'config',
      targetId: 'global',
      details: req.body,
    });

    res.json({ config: current });
  } catch (err) {
    next(err);
  }
}

module.exports = { getConfig, updateConfig };
