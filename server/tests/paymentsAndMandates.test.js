const crypto = require('crypto');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const {
  User,
  Otp,
  Goal,
  Transaction,
  Streak,
  Sweep,
  Mandate,
  PaymentOrder,
} = require('../src/models');

let mongoServer;

async function loginTestUser(phone = '9876544441', name = 'UPI Saver') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

describe('UPI Payments & AutoPay Mandates API', () => {
  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
    process.env.OTP_PROVIDER_KEY = 'dev_mock_otp';
    process.env.PAYMENT_WEBHOOK_SECRET = 'test_webhook_secret';

    mongoServer = await MongoMemoryServer.create({
      binary: { version: '6.0.15' },
    });
    await connectDB(mongoServer.getUri());
  }, 300000);

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Otp.deleteMany({}),
      Goal.deleteMany({}),
      Transaction.deleteMany({}),
      Streak.deleteMany({}),
      Sweep.deleteMany({}),
      Mandate.deleteMany({}),
      PaymentOrder.deleteMany({}),
    ]);
  });

  it('creates UPI order with QR, verifies idempotently, and supports webhook settlement', async () => {
    const auth = await loginTestUser();
    const token = auth.accessToken;

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Laptop Fund', targetAmount: 2000 });
    const goalId = goalRes.body.goal.id;

    const orderRes = await request(app)
      .post('/api/payments/upi/order')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 150, goalId });

    expect(orderRes.statusCode).toBe(201);
    expect(orderRes.body.order.provider).toBe('simulated');
    expect(orderRes.body.order.upiIntentUrl).toContain('upi://pay?');
    expect(orderRes.body.order.qrDataUrl).toContain('data:image/png;base64,');

    const orderId = orderRes.body.order.orderId;

    const verifyRes = await request(app)
      .post('/api/payments/upi/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId, paymentId: 'pay_test_1' });

    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.transaction.amount).toBe(150);
    expect(verifyRes.body.goal.savedAmount).toBe(150);
    expect(verifyRes.body.streak.currentStreak).toBe(1);

    // Idempotent replay
    const replayRes = await request(app)
      .post('/api/payments/upi/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId, paymentId: 'pay_test_1' });
    expect(replayRes.statusCode).toBe(200);
    expect(replayRes.body.idempotentReplay).toBe(true);

    // Second order settled via HMAC-signed Razorpay webhook
    const order2Res = await request(app)
      .post('/api/payments/upi/order')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 50, goalId });
    const order2Id = order2Res.body.order.orderId;

    const webhookBody = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_hook_2',
            order_id: order2Id,
          },
        },
      },
    };
    const rawStr = JSON.stringify(webhookBody);
    const badWebhook = await request(app)
      .post('/api/payments/webhook/razorpay')
      .set('x-razorpay-signature', 'invalid_sig')
      .send(webhookBody);
    expect(badWebhook.statusCode).toBe(401);

    const validSig = crypto
      .createHmac('sha256', process.env.PAYMENT_WEBHOOK_SECRET)
      .update(rawStr)
      .digest('hex');

    const okWebhook = await request(app)
      .post('/api/payments/webhook/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .send(rawStr);
    expect(okWebhook.statusCode).toBe(200);
    expect(okWebhook.body.received).toBe(true);

    const updatedGoal = await Goal.findById(goalId).lean();
    expect(updatedGoal.savedAmount).toBe(200);
  });

  it('manages full UPI AutoPay mandate lifecycle and debit limits', async () => {
    const auth = await loginTestUser('9876544442', 'Mandate Saver');
    const token = auth.accessToken;

    const badVpa = await request(app)
      .post('/api/mandates')
      .set('Authorization', `Bearer ${token}`)
      .send({ upiId: 'not-a-upi-id', maxAmount: 500, consentAccepted: true });
    expect(badVpa.statusCode).toBe(400);

    const noConsent = await request(app)
      .post('/api/mandates')
      .set('Authorization', `Bearer ${token}`)
      .send({ upiId: 'aarav@okicici', maxAmount: 500, consentAccepted: false });
    expect(noConsent.statusCode).toBe(400);
    expect(noConsent.body.error.code).toBe('CONSENT_REQUIRED');

    const createRes = await request(app)
      .post('/api/mandates')
      .set('Authorization', `Bearer ${token}`)
      .send({
        upiId: 'aarav@okicici',
        maxAmount: 500,
        frequency: 'weekly',
        consentAccepted: true,
      });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.mandate.status).toBe('pending_auth');
    const mandateDbId = createRes.body.mandate.id;

    // Authorize mandate
    const authRes = await request(app)
      .post(`/api/mandates/${mandateDbId}/authorize`)
      .set('Authorization', `Bearer ${token}`);
    expect(authRes.statusCode).toBe(200);
    expect(authRes.body.mandate.status).toBe('active');

    // Reject debit exceeding maxAmount
    const overLimit = await request(app)
      .post(`/api/mandates/${mandateDbId}/debit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 600 });
    expect(overLimit.statusCode).toBe(422);
    expect(overLimit.body.error.code).toBe('MANDATE_LIMIT_EXCEEDED');

    // Execute debit within limit
    const debitRes = await request(app)
      .post(`/api/mandates/${mandateDbId}/debit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100 });
    expect(debitRes.statusCode).toBe(201);
    expect(debitRes.body.transaction.amount).toBe(100);
    expect(debitRes.body.mandate.totalDebited).toBe(100);

    // Pause -> Resume -> Cancel
    const pauseRes = await request(app)
      .patch(`/api/mandates/${mandateDbId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'paused' });
    expect(pauseRes.body.mandate.status).toBe('paused');

    const cancelRes = await request(app)
      .patch(`/api/mandates/${mandateDbId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'cancelled' });
    expect(cancelRes.body.mandate.status).toBe('cancelled');

    const postCancelDebit = await request(app)
      .post(`/api/mandates/${mandateDbId}/debit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 50 });
    expect(postCancelDebit.statusCode).toBe(409);
  });
});
