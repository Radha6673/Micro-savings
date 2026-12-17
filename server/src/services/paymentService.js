const mongoose = require('mongoose');
const {
  PaymentOrder,
  Mandate,
  Goal,
  Transaction,
  Sweep,
  AppConfig,
} = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { checkMilestones } = require('./milestoneEngine');
const { sendNotification } = require('./notificationService');
const { trackEvent } = require('./analyticsService');
const paymentGateway = require('./paymentGateway');

async function assertPaymentsEnabled() {
  const config = await AppConfig.findOne({ key: 'global' }).lean();
  if (config?.maintenanceMode) {
    throw new AppError(
      'Payments are temporarily paused for maintenance',
      503,
      'MAINTENANCE_MODE'
    );
  }
}

async function resolveOptionalActiveGoal(userId, goalId) {
  if (!goalId) return null;
  if (!mongoose.isValidObjectId(goalId)) {
    throw new AppError('Invalid goal ID', 400, 'INVALID_GOAL_ID');
  }
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) {
    throw new AppError('Goal not found', 404, 'GOAL_NOT_FOUND');
  }
  if (goal.status !== 'active') {
    throw new AppError(
      `Cannot deposit into a ${goal.status} goal`,
      409,
      'GOAL_NOT_ACTIVE'
    );
  }
  return goal;
}

async function settlePaidOrder(orderId, { paymentId, source = 'client_verify' } = {}) {
  const existingOrder = await PaymentOrder.findOne({ orderId });
  if (!existingOrder) {
    throw new AppError('Payment order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (existingOrder.status === 'paid') {
    const existingTx = existingOrder.transactionId
      ? await Transaction.findById(existingOrder.transactionId).populate('goalId', 'title')
      : null;
    return {
      order: existingOrder,
      transaction: existingTx,
      idempotentReplay: true,
    };
  }

  const finalPaymentId = paymentId || `pay_sim_${Date.now()}`;
  const lockedOrder = await PaymentOrder.findOneAndUpdate(
    { _id: existingOrder._id, status: 'created' },
    {
      $set: {
        status: 'paid',
        gatewayPaymentId: finalPaymentId,
        paidAt: new Date(),
      },
    },
    { new: true }
  );

  if (!lockedOrder) {
    const settled = await PaymentOrder.findById(existingOrder._id);
    const existingTx = settled?.transactionId
      ? await Transaction.findById(settled.transactionId).populate('goalId', 'title')
      : null;
    return {
      order: settled,
      transaction: existingTx,
      idempotentReplay: true,
    };
  }

  const transaction = await Transaction.create({
    userId: lockedOrder.userId,
    goalId: lockedOrder.goalId || undefined,
    amount: lockedOrder.amount,
    type: 'deposit',
    partnerOrderId: finalPaymentId,
    idempotencyKey: `upi_${lockedOrder.orderId}`,
    status: 'completed',
  });

  lockedOrder.transactionId = transaction._id;
  await lockedOrder.save();

  let goal = null;
  if (lockedOrder.goalId) {
    goal = await Goal.findById(lockedOrder.goalId);
    if (goal) {
      goal.savedAmount = Math.round((goal.savedAmount + lockedOrder.amount) * 100) / 100;
      if (goal.savedAmount >= goal.targetAmount) {
        goal.status = 'completed';
      }
      await goal.save();
    }
  }

  const milestoneResult = await checkMilestones(lockedOrder.userId);

  await Promise.all([
    sendNotification(lockedOrder.userId, {
      category: 'transactional',
      code: 'UPI_DEPOSIT_SUCCESS',
      title: `UPI deposit of ₹${lockedOrder.amount} received!`,
      body: goal
        ? `Added ₹${lockedOrder.amount} to "${goal.title}" (${lockedOrder.provider}).`
        : `Added ₹${lockedOrder.amount} to your savings (${lockedOrder.provider}).`,
      data: {
        orderId: lockedOrder.orderId,
        paymentId: finalPaymentId,
      },
    }),
    trackEvent({
      userId: lockedOrder.userId,
      eventName: 'upi_deposit_completed',
      properties: {
        amount: lockedOrder.amount,
        provider: lockedOrder.provider,
        source,
      },
    }),
  ]);

  return {
    order: lockedOrder,
    transaction,
    goal,
    milestoneResult,
    idempotentReplay: false,
  };
}

async function debitAutoPayMandate(userId, mandateIdOrDbId, { amount, goalId } = {}) {
  await assertPaymentsEnabled();

  const query = mongoose.isValidObjectId(mandateIdOrDbId)
    ? { _id: mandateIdOrDbId, userId }
    : { mandateId: mandateIdOrDbId, userId };

  const mandate = await Mandate.findOne(query);
  if (!mandate) {
    throw new AppError('UPI AutoPay mandate not found', 404, 'MANDATE_NOT_FOUND');
  }

  const numericAmount = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(numericAmount) || numericAmount < 1) {
    throw new AppError('Debit amount must be at least ₹1', 422, 'INVALID_AMOUNT');
  }

  const charge = paymentGateway.executeMandateCharge({
    mandate,
    amount: numericAmount,
  });

  const targetGoalId = goalId || (mandate.goalId ? mandate.goalId.toString() : null);
  let goal = null;
  if (targetGoalId) {
    if (goalId) {
      goal = await resolveOptionalActiveGoal(userId, goalId);
    } else {
      goal = await Goal.findOne({ _id: targetGoalId, userId, status: 'active' });
    }
  }

  const transaction = await Transaction.create({
    userId,
    goalId: goal ? goal._id : undefined,
    amount: numericAmount,
    type: 'deposit',
    partnerOrderId: charge.paymentId,
    status: 'completed',
  });

  if (goal) {
    goal.savedAmount = Math.round((goal.savedAmount + numericAmount) * 100) / 100;
    if (goal.savedAmount >= goal.targetAmount) {
      goal.status = 'completed';
    }
    await goal.save();
  }

  const sweep = await Sweep.create({
    userId,
    goalId: goal ? goal._id : null,
    transactionId: transaction._id,
    amount: numericAmount,
    spendCount: 0,
    trigger: 'manual',
    mandateId: mandate.mandateId,
    status: 'completed',
  });

  mandate.lastDebitedAt = new Date();
  mandate.totalDebited = Math.round((mandate.totalDebited + numericAmount) * 100) / 100;
  await mandate.save();

  const milestoneResult = await checkMilestones(userId);

  await Promise.all([
    sendNotification(userId, {
      category: 'transactional',
      code: 'AUTOPAY_DEBIT_SUCCESS',
      title: `AutoPay debit of ₹${numericAmount} succeeded`,
      body: `Debited via ${mandate.upiId} (${mandate.mandateId}).`,
      data: { mandateId: mandate.mandateId, amount: numericAmount },
    }),
    trackEvent({
      userId,
      eventName: 'mandate_debited',
      properties: {
        amount: numericAmount,
        mandateId: mandate.mandateId,
        provider: mandate.provider,
      },
    }),
  ]);

  return {
    mandate,
    sweep,
    transaction,
    goal,
    milestoneResult,
  };
}

module.exports = {
  assertPaymentsEnabled,
  resolveOptionalActiveGoal,
  settlePaidOrder,
  debitAutoPayMandate,
};
