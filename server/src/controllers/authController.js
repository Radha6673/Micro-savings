const { User, Otp, Streak, Goal, Transaction } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const {
  sha256,
  safeEqualHex,
  generateOtp,
  normalizeIndianPhone,
} = require('../utils/crypto');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/tokens');
const { sendOtpSms, isMockOtpMode } = require('../services/otpProvider');
const firebaseAdmin = require('../services/firebaseAdmin');
const { checkMilestones } = require('../services/milestoneEngine');
const { trackEvent } = require('../services/analyticsService');

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_LOCK_MS = 15 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    phone: user.phone || null,
    email: user.email || null,
    authProvider: user.authProvider || 'phone',
    language: user.language || 'en',
    kycStatus: user.kycStatus,
    reminder: user.reminder || {
      time: '20:00',
      enabled: true,
      categories: { transactional: true, reminders: true, promotional: true },
    },
    createdAt: user.createdAt,
  };
}

async function sendOtp(req, res, next) {
  try {
    const normalizedPhone = normalizeIndianPhone(req.body.phone);
    if (!normalizedPhone) {
      throw new AppError('Please provide a valid Indian mobile number', 400, 'INVALID_PHONE');
    }

    const existingUser = await User.findOne({ phone: normalizedPhone }).select('otpLockedUntil status');
    if (existingUser?.status === 'suspended') {
      throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }
    if (existingUser?.otpLockedUntil && existingUser.otpLockedUntil > new Date()) {
      throw new AppError(
        'Too many failed OTP attempts. Please try again after 15 minutes.',
        429,
        'AUTH_LOCKED'
      );
    }

    await Otp.updateMany({ phone: normalizedPhone, used: false }, { used: true });

    const otp = generateOtp();
    const otpDoc = await Otp.create({
      phone: normalizedPhone,
      otpHash: sha256(otp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    await sendOtpSms(normalizedPhone, otp);

    const response = {
      message: 'OTP sent successfully',
      phone: normalizedPhone,
      requestId: otpDoc._id.toString(),
      resendAfterSec: 30,
    };

    if (isMockOtpMode()) {
      response.devOtp = otp;
    }

    res.json(response);
  } catch (err) {
    next(err);
  }
}

async function issueUserSession({
  phone,
  email,
  firebaseUid,
  authProvider = 'phone',
  name,
  language,
  ip = '',
}) {
  const lookupClauses = [];
  if (firebaseUid) lookupClauses.push({ firebaseUid });
  if (phone) lookupClauses.push({ phone });
  if (email) lookupClauses.push({ email: email.toLowerCase() });

  let user = lookupClauses.length ? await User.findOne({ $or: lookupClauses }) : null;
  const now = new Date();
  let isNew = false;

  if (!user) {
    isNew = true;
    const initialConsents = [
      { type: 'terms', version: '1.0', grantedAt: now, ip },
      { type: 'privacy', version: '1.0', grantedAt: now, ip },
    ];
    const newUserDoc = {
      name: name || '',
      language: language || 'en',
      authProvider,
      consents: initialConsents,
    };
    if (phone) newUserDoc.phone = phone;
    if (email) newUserDoc.email = email.toLowerCase();
    if (firebaseUid) newUserDoc.firebaseUid = firebaseUid;
    user = await User.create(newUserDoc);
  } else {
    if (name && !user.name) user.name = name;
    if (firebaseUid && !user.firebaseUid) user.firebaseUid = firebaseUid;
    if (email && !user.email) user.email = email.toLowerCase();
    if (phone && !user.phone) user.phone = phone;
    user.otpLockedUntil = null;
  }

  if (user.status === 'suspended') {
    throw new AppError(
      `Account suspended${user.suspendedReason ? `: ${user.suspendedReason}` : ''}`,
      403,
      'ACCOUNT_SUSPENDED'
    );
  }

  await Streak.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { userId: user._id } },
    { upsert: true, new: true }
  );

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = sha256(refreshToken);
  await user.save();

  if (isNew) {
    await trackEvent({
      userId: user._id,
      eventName: 'signup_completed',
      language: user.language,
    });
  }

  return {
    user: { ...serializeUser(user), isNew },
    accessToken,
    refreshToken,
  };
}

async function verifyOtp(req, res, next) {
  try {
    const normalizedPhone = normalizeIndianPhone(req.body.phone);
    if (!normalizedPhone) {
      throw new AppError('Please provide a valid Indian mobile number', 400, 'INVALID_PHONE');
    }

    const existingLockedUser = await User.findOne({ phone: normalizedPhone }).select('otpLockedUntil');
    if (existingLockedUser?.otpLockedUntil && existingLockedUser.otpLockedUntil > new Date()) {
      throw new AppError(
        'Too many failed OTP attempts. Please try again after 15 minutes.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }

    const otpRecord = await Otp.findOne({
      phone: normalizedPhone,
      used: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      throw new AppError('OTP expired or invalid', 401, 'OTP_EXPIRED_OR_INVALID');
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError('Maximum OTP verification attempts exceeded', 429, 'OTP_MAX_ATTEMPTS');
    }

    const incomingHash = sha256(req.body.otp);
    if (!safeEqualHex(incomingHash, otpRecord.otpHash)) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      if (otpRecord.attempts >= MAX_OTP_ATTEMPTS && existingLockedUser) {
        existingLockedUser.otpLockedUntil = new Date(Date.now() + OTP_LOCK_MS);
        await existingLockedUser.save();
      }
      throw new AppError('Invalid OTP', 401, 'INVALID_OTP');
    }

    otpRecord.used = true;
    await otpRecord.save();

    const session = await issueUserSession({
      phone: normalizedPhone,
      name: req.body.name,
      language: req.body.language,
      ip: req.ip || '',
    });

    res.json(session);
  } catch (err) {
    next(err);
  }
}

async function firebaseLogin(req, res, next) {
  try {
    const decoded = await firebaseAdmin.verifyFirebaseIdToken(req.body.idToken);

    if (decoded?.phone_number) {
      const normalizedPhone = normalizeIndianPhone(decoded.phone_number);
      if (!normalizedPhone) {
        throw new AppError(
          'Firebase account does not have a valid Indian mobile number',
          400,
          'INVALID_PHONE'
        );
      }

      const session = await issueUserSession({
        phone: normalizedPhone,
        firebaseUid: decoded.uid,
        authProvider: 'phone',
        name: req.body.name || decoded.name || '',
        language: req.body.language,
        ip: req.ip || '',
      });
      return res.json(session);
    }

    if (decoded?.email) {
      if (!decoded.email_verified) {
        throw new AppError(
          'Please verify your email address before signing in',
          401,
          'EMAIL_NOT_VERIFIED'
        );
      }
      const signInProvider = decoded.firebase?.sign_in_provider;
      const authProvider = signInProvider === 'google.com' ? 'google' : 'email';

      const session = await issueUserSession({
        email: decoded.email.toLowerCase(),
        firebaseUid: decoded.uid,
        authProvider,
        name: req.body.name || decoded.name || '',
        language: req.body.language,
        ip: req.ip || '',
      });
      return res.json(session);
    }

    throw new AppError(
      'Firebase account does not contain a verified phone number or email',
      400,
      'INVALID_FIREBASE_IDENTITY'
    );
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    let payload;
    try {
      payload = verifyRefreshToken(req.body.refreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || !user.refreshTokenHash) {
      throw new AppError('Refresh token revoked or invalid', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (user.status === 'suspended') {
      throw new AppError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }

    const incomingHash = sha256(req.body.refreshToken);
    if (!safeEqualHex(incomingHash, user.refreshTokenHash)) {
      // Possible token reuse: revoke active session
      user.refreshTokenHash = null;
      await user.save();
      throw new AppError('Refresh token invalid or reused', 401, 'INVALID_REFRESH_TOKEN');
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = sha256(refreshToken);
    await user.save();

    res.json({ accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await User.findByIdAndUpdate(req.user.id, { refreshTokenHash: null });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function logoutAll(req, res, next) {
  try {
    await User.findByIdAndUpdate(req.user.id, {
      refreshTokenHash: null,
      $inc: { tokenVersion: 1 },
    });
    res.json({ message: 'Logged out from all devices' });
  } catch (err) {
    next(err);
  }
}

async function devDemoLogin(_req, res, next) {
  try {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_DEMO_LOGIN !== 'true'
    ) {
      throw new AppError('Demo login is disabled in production', 404, 'NOT_FOUND');
    }

    const demoPhone = '+919999999999';
    let user = await User.findOne({ phone: demoPhone });
    let isNew = false;
    if (!user) {
      isNew = true;
      user = await User.create({
        phone: demoPhone,
        name: 'Demo Saver',
        status: 'active',
      });
    } else if (user.status === 'suspended') {
      user.status = 'active';
      user.suspendedReason = '';
      user.suspendedAt = null;
    }

    const existingGoals = await Goal.countDocuments({ userId: user._id });
    if (existingGoals === 0) {
      const bikeGoal = await Goal.create({
        userId: user._id,
        title: 'Bike Fund',
        targetAmount: 30000,
        savedAmount: 18000,
        deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      });
      const emergencyGoal = await Goal.create({
        userId: user._id,
        title: 'Emergency Fund',
        targetAmount: 5000,
        savedAmount: 3200,
        deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
      });

      const dayMs = 24 * 60 * 60 * 1000;
      await Transaction.insertMany([
        {
          userId: user._id,
          goalId: bikeGoal._id,
          amount: 500,
          type: 'deposit',
          status: 'completed',
          createdAt: new Date(Date.now() - 2 * dayMs),
        },
        {
          userId: user._id,
          goalId: emergencyGoal._id,
          amount: 200,
          type: 'deposit',
          status: 'completed',
          createdAt: new Date(Date.now() - dayMs),
        },
        {
          userId: user._id,
          goalId: bikeGoal._id,
          amount: 50,
          type: 'deposit',
          status: 'completed',
          createdAt: new Date(),
        },
      ]);

      await Streak.findOneAndUpdate(
        { userId: user._id },
        {
          $set: {
            currentStreak: 5,
            longestStreak: 7,
            lastSavedDate: new Date(),
          },
        },
        { upsert: true }
      );
      await checkMilestones(user._id);
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = sha256(refreshToken);
    await user.save();

    if (isNew) {
      await trackEvent({
        userId: user._id,
        eventName: 'signup_completed',
        language: user.language,
      });
    }

    res.json({
      user: { ...serializeUser(user), isNew: false },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  serializeUser,
  sendOtp,
  verifyOtp,
  firebaseLogin,
  refresh,
  me,
  logout,
  logoutAll,
  devDemoLogin,
};
