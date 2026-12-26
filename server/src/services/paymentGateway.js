const crypto = require('crypto');
const QRCode = require('qrcode');
const { AppError } = require('../middleware/errorHandler');

function isRazorpayConfigured() {
  const key = process.env.PAYMENT_GATEWAY_KEY || '';
  const secret = process.env.PAYMENT_GATEWAY_SECRET || '';
  return Boolean(
    key.startsWith('rzp_') &&
      secret &&
      !secret.includes('your_secret')
  );
}

function getRazorpayKeyId() {
  return isRazorpayConfigured() ? process.env.PAYMENT_GATEWAY_KEY : null;
}

function buildUpiIntentUrl({ amount, receipt }) {
  const vpa = process.env.UPI_MERCHANT_VPA || 'microsave@upi';
  const name = encodeURIComponent(process.env.UPI_MERCHANT_NAME || 'MicroSave');
  const tr = encodeURIComponent(receipt);
  return `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${name}&am=${Number(amount).toFixed(2)}&cu=INR&tr=${tr}`;
}

async function generateUpiQrDataUrl(upiIntentUrl) {
  try {
    return await QRCode.toDataURL(upiIntentUrl, {
      width: 240,
      margin: 1,
    });
  } catch {
    return null;
  }
}

async function createUpiOrder({ amount, receipt, notes = {} }) {
  const hasCustomVpa = Boolean((process.env.UPI_MERCHANT_VPA || '').trim());

  if (isRazorpayConfigured()) {
    const upiIntentUrl = hasCustomVpa ? buildUpiIntentUrl({ amount, receipt }) : null;
    const qrDataUrl = upiIntentUrl ? await generateUpiQrDataUrl(upiIntentUrl) : null;

    const authHeader = Buffer.from(
      `${process.env.PAYMENT_GATEWAY_KEY}:${process.env.PAYMENT_GATEWAY_SECRET}`
    ).toString('base64');

    let response;
    try {
      response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(Number(amount) * 100),
          currency: 'INR',
          receipt,
          notes,
        }),
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new AppError(
        'Could not reach Razorpay payment gateway',
        502,
        'PAYMENT_GATEWAY_UNREACHABLE'
      );
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.id) {
      throw new AppError(
        payload?.error?.description || 'Failed to create Razorpay order',
        502,
        'PAYMENT_ORDER_FAILED'
      );
    }

    return {
      provider: 'razorpay',
      orderId: payload.id,
      amount: Number(amount),
      currency: payload.currency || 'INR',
      upiIntentUrl,
      qrDataUrl,
      keyId: process.env.PAYMENT_GATEWAY_KEY,
    };
  }

  const upiIntentUrl = buildUpiIntentUrl({ amount, receipt });
  const qrDataUrl = await generateUpiQrDataUrl(upiIntentUrl);

  return {
    provider: 'simulated',
    orderId: `sim_order_${crypto.randomBytes(6).toString('hex')}`,
    amount: Number(amount),
    currency: 'INR',
    upiIntentUrl,
    qrDataUrl,
    keyId: null,
  };
}

function timingSafeHexEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function verifyPaymentSignature({ provider, orderId, paymentId, signature }) {
  if (provider === 'razorpay') {
    if (!orderId || !paymentId || !signature) {
      return false;
    }
    const secret = process.env.PAYMENT_GATEWAY_SECRET || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return timingSafeHexEqual(expected, String(signature).toLowerCase());
  }

  return Boolean(orderId);
}

function verifyWebhookSignature(rawBody, signature) {
  const secret =
    process.env.PAYMENT_WEBHOOK_SECRET || process.env.PAYMENT_GATEWAY_SECRET || '';
  if (!secret || !signature || !rawBody) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  return timingSafeHexEqual(expected, String(signature).toLowerCase());
}

function createMandateReference() {
  return {
    provider: isRazorpayConfigured() ? 'razorpay' : 'simulated',
    mandateId: `md_${crypto.randomBytes(6).toString('hex')}`,
  };
}

function executeMandateCharge({ mandate, amount }) {
  if (!mandate || mandate.status !== 'active') {
    throw new AppError('Mandate is not active', 409, 'MANDATE_NOT_ACTIVE');
  }
  if (Number(amount) > Number(mandate.maxAmount)) {
    throw new AppError(
      `Debit amount ₹${amount} exceeds mandate limit of ₹${mandate.maxAmount}`,
      422,
      'MANDATE_LIMIT_EXCEEDED'
    );
  }
  return {
    paymentId: `autopay_${crypto.randomBytes(6).toString('hex')}`,
    status: 'completed',
  };
}

module.exports = {
  isRazorpayConfigured,
  getRazorpayKeyId,
  buildUpiIntentUrl,
  createUpiOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  createMandateReference,
  executeMandateCharge,
};
