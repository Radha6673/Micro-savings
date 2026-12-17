const crypto = require('crypto');
const { User, Referral, Streak, Transaction } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { sendNotification } = require('./notificationService');
const { trackEvent } = require('./analyticsService');

const MAX_FREEZES_WITH_REFERRAL = 3;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRandomCode() {
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `MS${suffix}`;
}

async function ensureUserReferralCode(userId) {
  const user = await User.findById(userId).select('referralCode name');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  if (user.referralCode) {
    return user.referralCode;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateRandomCode();
    try {
      const updated = await User.findOneAndUpdate(
        { _id: userId, $or: [{ referralCode: { $exists: false } }, { referralCode: null }] },
        { $set: { referralCode: candidate } },
        { new: true }
      );
      if (updated?.referralCode) {
        return updated.referralCode;
      }
      const refetched = await User.findById(userId).select('referralCode').lean();
      if (refetched?.referralCode) {
        return refetched.referralCode;
      }
    } catch (err) {
      if (err.code !== 11000) {
        throw err;
      }
    }
  }

  throw new AppError('Could not generate referral code', 500, 'REFERRAL_CODE_ERROR');
}

async function grantFreezeToken(userId, amount = 1) {
  let streak = await Streak.findOne({ userId });
  if (!streak) {
    streak = new Streak({ userId, freezeCount: 0 });
  }
  const current = streak.freezeCount || 0;
  if (current < MAX_FREEZES_WITH_REFERRAL) {
    streak.freezeCount = Math.min(MAX_FREEZES_WITH_REFERRAL, current + amount);
    await streak.save();
  }
  return streak.freezeCount;
}

async function completeReferralRewardIfEligible(userId) {
  const pending = await Referral.findOneAndUpdate(
    { referredUserId: userId, status: 'pending' },
    { $set: { status: 'rewarded', rewardGrantedAt: new Date() } },
    { new: true }
  );

  if (!pending) {
    return null;
  }

  const freezesPerPerson = pending.rewardFreezes || 1;
  await Promise.all([
    grantFreezeToken(pending.referrerUserId, freezesPerPerson),
    grantFreezeToken(pending.referredUserId, freezesPerPerson),
  ]);

  await Promise.all([
    sendNotification(pending.referrerUserId, {
      category: 'motivational',
      code: 'REFERRAL_REWARD',
      title: 'Referral bonus unlocked!',
      body: `Your friend made their first save — +${freezesPerPerson} Streak Freeze added to your account.`,
      data: { referralId: pending._id.toString() },
    }),
    sendNotification(pending.referredUserId, {
      category: 'motivational',
      code: 'REFERRAL_REWARD',
      title: 'Welcome referral bonus!',
      body: `You earned +${freezesPerPerson} bonus Streak Freeze from your friend’s invite.`,
      data: { referralId: pending._id.toString() },
    }),
    trackEvent({
      userId: pending.referrerUserId,
      eventName: 'referral_rewarded',
      properties: { referredUserId: pending.referredUserId.toString() },
    }),
  ]);

  return pending;
}

async function applyReferralCode(userId, rawCode) {
  const normalizedCode = String(rawCode || '').trim().toUpperCase();
  if (!normalizedCode) {
    throw new AppError('Please enter a referral code', 400, 'INVALID_REFERRAL_CODE');
  }

  const [user, existingReferral] = await Promise.all([
    User.findById(userId).select('referredBy referralCode'),
    Referral.findOne({ referredUserId: userId }).lean(),
  ]);

  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  if (user.referredBy || existingReferral) {
    throw new AppError('You have already applied a referral code', 409, 'REFERRAL_ALREADY_APPLIED');
  }

  const referrer = await User.findOne({
    referralCode: normalizedCode,
    status: 'active',
  }).select('_id name referralCode');

  if (!referrer) {
    throw new AppError('Referral code not found', 404, 'INVALID_REFERRAL_CODE');
  }
  if (referrer._id.toString() === userId.toString()) {
    throw new AppError('You cannot use your own referral code', 400, 'SELF_REFERRAL_NOT_ALLOWED');
  }

  const referral = await Referral.create({
    referrerUserId: referrer._id,
    referredUserId: user._id,
    code: normalizedCode,
    status: 'pending',
    rewardFreezes: 1,
  });

  user.referredBy = referrer._id;
  await user.save();

  await trackEvent({
    userId,
    eventName: 'referral_applied',
    properties: { code: normalizedCode },
  });

  const hasSavedBefore = await Transaction.exists({
    userId,
    status: 'completed',
    type: { $in: ['deposit', 'roundup'] },
  });

  if (hasSavedBefore) {
    const rewarded = await completeReferralRewardIfEligible(userId);
    return {
      referral: rewarded || referral,
      rewardedNow: Boolean(rewarded),
    };
  }

  return {
    referral,
    rewardedNow: false,
  };
}

async function getReferralSummary(userId) {
  const [referralCode, referrals, applied] = await Promise.all([
    ensureUserReferralCode(userId),
    Referral.find({ referrerUserId: userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('referredUserId', 'name phone createdAt')
      .lean(),
    Referral.findOne({ referredUserId: userId })
      .populate('referrerUserId', 'name')
      .lean(),
  ]);

  const rewardedCount = referrals.filter((r) => r.status === 'rewarded').length;
  const pendingCount = referrals.length - rewardedCount;
  const freezesEarned =
    referrals
      .filter((r) => r.status === 'rewarded')
      .reduce((sum, r) => sum + (r.rewardFreezes || 1), 0) +
    (applied?.status === 'rewarded' ? applied.rewardFreezes || 1 : 0);

  return {
    referralCode,
    stats: {
      totalReferred: referrals.length,
      rewardedCount,
      pendingCount,
      freezesEarned,
    },
    appliedReferral: applied
      ? {
          code: applied.code,
          status: applied.status,
          referrerName: applied.referrerUserId?.name || 'A friend',
          rewardGrantedAt: applied.rewardGrantedAt,
        }
      : null,
    referrals: referrals.map((r) => {
      const phone = r.referredUserId?.phone || '';
      const maskedPhone =
        phone.length >= 4 ? `••••${phone.slice(-4)}` : 'Friend';
      return {
        id: r._id.toString(),
        friendName: r.referredUserId?.name || maskedPhone,
        status: r.status,
        rewardFreezes: r.rewardFreezes || 1,
        createdAt: r.createdAt,
        rewardGrantedAt: r.rewardGrantedAt,
      };
    }),
  };
}

module.exports = {
  ensureUserReferralCode,
  applyReferralCode,
  completeReferralRewardIfEligible,
  getReferralSummary,
};
