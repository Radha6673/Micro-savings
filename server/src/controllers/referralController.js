const {
  getReferralSummary,
  applyReferralCode,
} = require('../services/referralService');

async function getMyReferrals(req, res, next) {
  try {
    const summary = await getReferralSummary(req.user.id);
    res.json(summary);
  } catch (err) {
    next(err);
  }
}

async function applyCode(req, res, next) {
  try {
    const result = await applyReferralCode(req.user.id, req.body.code);
    const summary = await getReferralSummary(req.user.id);
    res.status(201).json({
      message: result.rewardedNow
        ? 'Referral code applied and +1 Streak Freeze unlocked!'
        : 'Referral code applied! Make your first save to unlock +1 Streak Freeze for both of you.',
      rewardedNow: result.rewardedNow,
      ...summary,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyReferrals, applyCode };
