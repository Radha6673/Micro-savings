const mongoose = require('mongoose');
const { Mandate } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { serializeGoal } = require('./goalController');
const { serializeTransaction } = require('./savingsController');
const paymentGateway = require('../services/paymentGateway');
const {
  resolveOptionalActiveGoal,
  debitAutoPayMandate,
} = require('../services/paymentService');
const { sendNotification } = require('../services/notificationService');
const { trackEvent } = require('../services/analyticsService');

function serializeMandate(mandate) {
  return {
    id: mandate._id.toString(),
    mandateId: mandate.mandateId,
    provider: mandate.provider,
    upiId: mandate.upiId,
    maxAmount: mandate.maxAmount,
    frequency: mandate.frequency,
    goalId: mandate.goalId?._id
      ? mandate.goalId._id.toString()
      : mandate.goalId?.toString() || null,
    goalTitle: mandate.goalId?.title || null,
    status: mandate.status,
    consentedAt: mandate.consentedAt,
    authorizedAt: mandate.authorizedAt,
    pausedAt: mandate.pausedAt,
    cancelledAt: mandate.cancelledAt,
    lastDebitedAt: mandate.lastDebitedAt,
    totalDebited: mandate.totalDebited,
    createdAt: mandate.createdAt,
  };
}

async function findUserMandate(userId, idParam) {
  const query = mongoose.isValidObjectId(idParam)
    ? { _id: idParam, userId }
    : { mandateId: idParam, userId };
  const mandate = await Mandate.findOne(query);
  if (!mandate) {
    throw new AppError('Mandate not found', 404, 'MANDATE_NOT_FOUND');
  }
  return mandate;
}

async function listMandates(req, res, next) {
  try {
    const mandates = await Mandate.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('goalId', 'title');

    res.json({
      mandates: mandates.map(serializeMandate),
    });
  } catch (err) {
    next(err);
  }
}

async function createMandate(req, res, next) {
  try {
    const { upiId, maxAmount, frequency, goalId, consentAccepted } = req.body;
    if (!consentAccepted) {
      throw new AppError(
        'Explicit AutoPay mandate consent is required',
        400,
        'CONSENT_REQUIRED'
      );
    }

    const goal = await resolveOptionalActiveGoal(req.user.id, goalId);
    const { provider, mandateId } = paymentGateway.createMandateReference();

    const mandate = await Mandate.create({
      userId: req.user.id,
      mandateId,
      provider,
      upiId: upiId.trim().toLowerCase(),
      maxAmount,
      frequency,
      goalId: goal ? goal._id : null,
      status: 'pending_auth',
      consentedAt: new Date(),
    });

    await mandate.populate('goalId', 'title');

    await trackEvent({
      userId: req.user.id,
      eventName: 'mandate_created',
      properties: { maxAmount, frequency, provider },
    });

    res.status(201).json({
      mandate: serializeMandate(mandate),
    });
  } catch (err) {
    next(err);
  }
}

async function authorizeMandate(req, res, next) {
  try {
    const mandate = await findUserMandate(req.user.id, req.params.id);
    if (mandate.status === 'cancelled') {
      throw new AppError(
        'Cancelled mandate cannot be authorized',
        409,
        'MANDATE_CANCELLED'
      );
    }

    mandate.status = 'active';
    mandate.authorizedAt = new Date();
    mandate.pausedAt = null;
    await mandate.save();
    await mandate.populate('goalId', 'title');

    await sendNotification(req.user.id, {
      category: 'transactional',
      code: 'MANDATE_ACTIVATED',
      title: 'UPI AutoPay Mandate Active',
      body: `AutoPay mandate (${mandate.upiId}) active up to ₹${mandate.maxAmount} (${mandate.frequency}). You can pause or cancel anytime.`,
      data: { mandateId: mandate.mandateId },
    });

    res.json({ mandate: serializeMandate(mandate) });
  } catch (err) {
    next(err);
  }
}

async function updateMandate(req, res, next) {
  try {
    const mandate = await findUserMandate(req.user.id, req.params.id);
    if (mandate.status === 'cancelled') {
      throw new AppError(
        'Cancelled mandate cannot be modified',
        409,
        'MANDATE_CANCELLED'
      );
    }

    const { status, maxAmount, frequency, goalId, cancelledReason } = req.body;

    if (maxAmount !== undefined) mandate.maxAmount = maxAmount;
    if (frequency !== undefined) mandate.frequency = frequency;
    if (goalId !== undefined) {
      if (goalId === null || goalId === '') {
        mandate.goalId = null;
      } else {
        const goal = await resolveOptionalActiveGoal(req.user.id, goalId);
        mandate.goalId = goal._id;
      }
    }

    if (status !== undefined) {
      if (status === 'paused') {
        mandate.status = 'paused';
        mandate.pausedAt = new Date();
      } else if (status === 'active') {
        if (!mandate.authorizedAt) {
          throw new AppError(
            'Mandate must be authorized before resuming',
            409,
            'MANDATE_NOT_AUTHORIZED'
          );
        }
        mandate.status = 'active';
        mandate.pausedAt = null;
      } else if (status === 'cancelled') {
        mandate.status = 'cancelled';
        mandate.cancelledAt = new Date();
        mandate.cancelledReason = cancelledReason || 'Cancelled by user';
      }
    }

    await mandate.save();
    await mandate.populate('goalId', 'title');

    res.json({ mandate: serializeMandate(mandate) });
  } catch (err) {
    next(err);
  }
}

async function debitMandate(req, res, next) {
  try {
    const result = await debitAutoPayMandate(req.user.id, req.params.id, {
      amount: req.body.amount,
      goalId: req.body.goalId,
    });
    await result.mandate.populate('goalId', 'title');

    res.status(201).json({
      mandate: serializeMandate(result.mandate),
      transaction: serializeTransaction(result.transaction),
      goal: result.goal ? serializeGoal(result.goal) : null,
      streak: result.milestoneResult.streak,
      totalSaved: result.milestoneResult.totalSaved,
      level: result.milestoneResult.level,
      newlyUnlocked: result.milestoneResult.newlyUnlocked,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listMandates,
  createMandate,
  authorizeMandate,
  updateMandate,
  debitMandate,
};
