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
  PendingRoundup,
  Sweep,
} = require('../src/models');
const { calculateRoundup } = require('../src/services/roundup');

let mongoServer;

async function loginTestUser(phone = '9876500001') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name: 'Roundup Tester' });
  return verifyRes.body;
}

describe('Round-Up calculation unit tests', () => {
  it('calculates spare change for ₹10, ₹50, and ₹100 buckets', () => {
    expect(calculateRoundup(187, 10)).toBe(3);
    expect(calculateRoundup(18, 10)).toBe(2);
    expect(calculateRoundup(200, 10)).toBe(0);
    expect(calculateRoundup(187, 50)).toBe(13);
    expect(calculateRoundup(187, 100)).toBe(13);
    expect(calculateRoundup(18.4, 10)).toBe(1.6);
  });

  it('rejects non-positive spend amounts', () => {
    expect(() => calculateRoundup(0, 10)).toThrow();
    expect(() => calculateRoundup(-25, 10)).toThrow();
  });
});

describe('Round-Ups API (/api/roundups)', () => {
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
      Goal.deleteMany({}),
      Transaction.deleteMany({}),
      Streak.deleteMany({}),
      PendingRoundup.deleteMany({}),
      Sweep.deleteMany({}),
    ]);
  });

  it('queues pending round-ups and auto-sweeps when threshold is reached', async () => {
    const auth = await loginTestUser();
    const token = auth.accessToken;

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Bike Fund', targetAmount: 5000 });
    const goalId = goalRes.body.goal.id;

    // Lower threshold to ₹10 and set default goal
    const settingsRes = await request(app)
      .patch('/api/roundups/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ roundTo: 10, sweepThreshold: 10, defaultGoalId: goalId });

    expect(settingsRes.statusCode).toBe(200);
    expect(settingsRes.body.roundup.sweepThreshold).toBe(10);

    // Spend 1: ₹187 -> ₹3 pending (below ₹10 threshold)
    const spend1 = await request(app)
      .post('/api/roundups/simulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ spendAmount: 187, merchant: 'Lunch' });

    expect(spend1.statusCode).toBe(201);
    expect(spend1.body.roundupAmount).toBe(3);
    expect(spend1.body.autoSwept).toBe(false);
    expect(spend1.body.roundup.pendingAmount).toBe(3);

    // Spend 2: ₹192 -> ₹8 round-up -> total ₹11 >= ₹10 -> auto-sweep!
    const spend2 = await request(app)
      .post('/api/roundups/simulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ spendAmount: 192, merchant: 'Groceries' });

    expect(spend2.statusCode).toBe(201);
    expect(spend2.body.roundupAmount).toBe(8);
    expect(spend2.body.autoSwept).toBe(true);
    expect(spend2.body.transaction.type).toBe('roundup');
    expect(spend2.body.transaction.amount).toBe(11);
    expect(spend2.body.goal.savedAmount).toBe(11);
    expect(spend2.body.roundup.pendingAmount).toBe(0);
    expect(spend2.body.streak.currentStreak).toBe(1);
  });

  it('supports manual sweep and rejects empty sweeps', async () => {
    const auth = await loginTestUser('9876500002');
    const token = auth.accessToken;

    const emptySweep = await request(app)
      .post('/api/roundups/sweep')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(emptySweep.statusCode).toBe(400);
    expect(emptySweep.body.error.code).toBe('NOTHING_TO_SWEEP');

    await request(app)
      .post('/api/roundups/simulate')
      .set('Authorization', `Bearer ${token}`)
      .send({ spendAmount: 18, merchant: 'Chai' });

    const manualSweep = await request(app)
      .post('/api/roundups/sweep')
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: 'sweep-key-1' });

    expect(manualSweep.statusCode).toBe(201);
    expect(manualSweep.body.transaction.amount).toBe(2);
    expect(manualSweep.body.sweep.trigger).toBe('manual');
    expect(manualSweep.body.roundup.pendingAmount).toBe(0);
  });
});
