const crypto = require('crypto');
const { PaymentOrder } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { serializeGoal } = require('./goalController');
const { serializeTransaction } = require('./savingsController');
const paymentGateway = require('../services/paymentGateway');
const {
  assertPaymentsEnabled,
  resolveOptionalActiveGoal,
  settlePaidOrder,
} = require('../services/paymentService');

function serializePaymentOrder(order, extra = {}) {
  return {
    id: order._id.toString(),
    orderId: order.orderId,
    provider: order.provider,
    amount: order.amount,
    currency: order.currency,
    purpose: order.purpose,
    goalId: order.goalId ? order.goalId.toString() : null,
    upiIntentUrl: order.upiIntentUrl,
    status: order.status,
    gatewayPaymentId: order.gatewayPaymentId || null,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    ...extra,
  };
}

async function getConfig(_req, res) {
  res.json({
    provider: paymentGateway.isRazorpayConfigured() ? 'razorpay' : 'simulated',
    keyId: paymentGateway.getRazorpayKeyId(),
  });
}

async function createUpiOrder(req, res, next) {
  try {
    await assertPaymentsEnabled();
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    const { goalId } = req.body;
    const goal = await resolveOptionalActiveGoal(req.user.id, goalId);

    const receipt = `ms_${crypto.randomBytes(6).toString('hex')}`;
    const gatewayOrder = await paymentGateway.createUpiOrder({
      amount,
      receipt,
      notes: {
        userId: req.user.id,
        goalId: goal ? goal._id.toString() : '',
      },
    });

    const orderDoc = await PaymentOrder.create({
      userId: req.user.id,
      orderId: gatewayOrder.orderId,
      provider: gatewayOrder.provider,
      amount,
      currency: gatewayOrder.currency,
      purpose: 'upi_deposit',
      goalId: goal ? goal._id : null,
      upiIntentUrl: gatewayOrder.upiIntentUrl,
      status: 'created',
    });

    res.status(201).json({
      order: serializePaymentOrder(orderDoc, {
        qrDataUrl: gatewayOrder.qrDataUrl,
        keyId: gatewayOrder.keyId,
      }),
    });
  } catch (err) {
    next(err);
  }
}

async function verifyUpiPayment(req, res, next) {
  try {
    const { orderId, paymentId, signature } = req.body;
    const order = await PaymentOrder.findOne({ orderId, userId: req.user.id });
    if (!order) {
      throw new AppError('Payment order not found', 404, 'ORDER_NOT_FOUND');
    }

    const valid = paymentGateway.verifyPaymentSignature({
      provider: order.provider,
      orderId,
      paymentId,
      signature,
    });
    if (!valid) {
      throw new AppError(
        'Invalid payment verification signature',
        400,
        'INVALID_PAYMENT_SIGNATURE'
      );
    }

    const settled = await settlePaidOrder(orderId, {
      paymentId,
      source: 'client_verify',
    });

    if (settled.idempotentReplay) {
      return res.status(200).json({
        order: serializePaymentOrder(settled.order),
        transaction: settled.transaction
          ? serializeTransaction(settled.transaction)
          : null,
        idempotentReplay: true,
      });
    }

    return res.status(200).json({
      order: serializePaymentOrder(settled.order),
      transaction: serializeTransaction(settled.transaction),
      goal: settled.goal ? serializeGoal(settled.goal) : null,
      streak: settled.milestoneResult.streak,
      totalSaved: settled.milestoneResult.totalSaved,
      level: settled.milestoneResult.level,
      newlyUnlocked: settled.milestoneResult.newlyUnlocked,
    });
  } catch (err) {
    return next(err);
  }
}

async function handleRazorpayWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(req.body || {});

    if (!paymentGateway.verifyWebhookSignature(rawBody, signature)) {
      throw new AppError('Invalid webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderId =
      paymentEntity?.order_id || req.body?.payload?.order?.entity?.id;
    const paymentId = paymentEntity?.id;

    if ((event === 'payment.captured' || event === 'order.paid') && orderId) {
      const existing = await PaymentOrder.findOne({ orderId }).lean();
      if (existing) {
        await settlePaidOrder(orderId, {
          paymentId,
          source: 'razorpay_webhook',
        });
      }
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getConfig,
  createUpiOrder,
  verifyUpiPayment,
  handleRazorpayWebhook,
};
