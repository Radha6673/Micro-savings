const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const {
  User,
  Otp,
  Transaction,
  Streak,
  Holding,
  HoldingOrder,
} = require('../src/models');

let mongoServer;

async function loginTestUser(phone = '9876555551', name = 'Investor') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

describe('Investment Buckets & Holdings API (/api/holdings)', () => {
  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
    process.env.OTP_PROVIDER_KEY = 'dev_mock_otp';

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
      Transaction.deleteMany({}),
      Streak.deleteMany({}),
      Holding.deleteMany({}),
      HoldingOrder.deleteMany({}),
    ]);
  });

  it('enforces KYC gate, buys Gold MF and Digital Gold with risk disclosure, and redeems', async () => {
    const auth = await loginTestUser();
    const token = auth.accessToken;

    // 1. Blocked before KYC
    const blockedBuy = await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_mf', amount: 100 });
    expect(blockedBuy.statusCode).toBe(403);
    expect(blockedBuy.body.error.code).toBe('KYC_REQUIRED');

    // 2. Reject invalid PAN format
    const badPan = await request(app)
      .post('/api/holdings/kyc/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ panNumber: '12345ABCDE' });
    expect(badPan.statusCode).toBe(400);
    expect(badPan.body.error.code).toBe('INVALID_PAN');

    // 3. Valid PAN verification unlocks investing
    const kycOk = await request(app)
      .post('/api/holdings/kyc/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ panNumber: 'ABCDE1234F', fullName: 'Aarav Shah' });
    expect(kycOk.statusCode).toBe(200);
    expect(kycOk.body.kycStatus).toBe('verified');

    // 4. Buy Gold MF (₹137 @ ₹68.5 NAV = 2 units) with idempotency
    const mfBuy = await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_mf', amount: 137, idempotencyKey: 'mf-buy-1' });
    expect(mfBuy.statusCode).toBe(201);
    expect(mfBuy.body.order.units).toBe(2);
    expect(mfBuy.body.holdings[0].units).toBe(2);
    expect(mfBuy.body.streak.currentStreak).toBe(1);

    const mfReplay = await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_mf', amount: 137, idempotencyKey: 'mf-buy-1' });
    expect(mfReplay.statusCode).toBe(200);
    expect(mfReplay.body.idempotentReplay).toBe(true);

    // 5. Digital Gold requires explicit risk disclosure
    const noRisk = await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_digital', amount: 103 });
    expect(noRisk.statusCode).toBe(400);
    expect(noRisk.body.error.code).toBe('RISK_DISCLOSURE_REQUIRED');

    const dgBuy = await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${token}`)
      .send({
        asset: 'gold_digital',
        amount: 103,
        riskDisclosureAccepted: true,
      });
    expect(dgBuy.statusCode).toBe(201);
    expect(dgBuy.body.order.gstAmount).toBe(3);

    // 6. Redeem 1 unit of Gold MF and reject over-redemption
    const badRedeem = await request(app)
      .post('/api/holdings/redeem')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_mf', units: 10 });
    expect(badRedeem.statusCode).toBe(422);
    expect(badRedeem.body.error.code).toBe('INSUFFICIENT_HOLDINGS');

    const redeemOk = await request(app)
      .post('/api/holdings/redeem')
      .set('Authorization', `Bearer ${token}`)
      .send({ asset: 'gold_mf', units: 1 });
    expect(redeemOk.statusCode).toBe(201);
    expect(redeemOk.body.order.side).toBe('redeem');
    expect(redeemOk.body.order.amountInr).toBe(68.5);

    const mfHolding = redeemOk.body.holdings.find((h) => h.asset === 'gold_mf');
    expect(mfHolding.units).toBe(1);
  });
});
