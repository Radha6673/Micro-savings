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
  Referral,
  UserNotification,
} = require('../src/models');

let mongoServer;

async function loginTestUser(phone, name = 'Tester') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

describe('Withdrawals & Referrals API', () => {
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
      Referral.deleteMany({}),
      UserNotification.deleteMany({}),
    ]);
  });

  it('withdraws from goals and general savings while keeping balances consistent', async () => {
    const auth = await loginTestUser('9876511111', 'Asha');
    const token = auth.accessToken;

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Phone Fund', targetAmount: 200 });
    const goalId = goalRes.body.goal.id;

    // Deposit ₹200 into goal (completes it) and ₹50 into General Savings
    await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 200, goalId });

    await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 50 });

    // Reject general withdrawal larger than ₹50 unallocated
    const badGeneral = await request(app)
      .post('/api/savings/withdraw')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100 });
    expect(badGeneral.statusCode).toBe(422);
    expect(badGeneral.body.error.code).toBe('INSUFFICIENT_GENERAL_BALANCE');

    // Withdraw ₹60 from completed goal -> goal reopens as active with ₹140 left
    const goalWithdraw = await request(app)
      .post('/api/savings/withdraw')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 60, goalId, reason: 'Emergency', idempotencyKey: 'wd-1' });
    expect(goalWithdraw.statusCode).toBe(201);
    expect(goalWithdraw.body.transaction.type).toBe('withdraw');
    expect(goalWithdraw.body.goal.savedAmount).toBe(140);
    expect(goalWithdraw.body.goal.status).toBe('active');
    expect(goalWithdraw.body.totalSaved).toBe(190);

    // Idempotent replay
    const replay = await request(app)
      .post('/api/savings/withdraw')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 60, goalId, idempotencyKey: 'wd-1' });
    expect(replay.statusCode).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
  });

  it('applies referral codes and grants +1 freeze token to both users after first save', async () => {
    const alice = await loginTestUser('9876522221', 'Alice');
    const bob = await loginTestUser('9876522222', 'Bob');

    const aliceRefRes = await request(app)
      .get('/api/referrals')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(aliceRefRes.statusCode).toBe(200);
    const aliceCode = aliceRefRes.body.referralCode;
    expect(aliceCode).toMatch(/^MS[A-Z0-9]{6}$/);

    // Reject self-referral
    const selfApply = await request(app)
      .post('/api/referrals/apply')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ code: aliceCode });
    expect(selfApply.statusCode).toBe(400);
    expect(selfApply.body.error.code).toBe('SELF_REFERRAL_NOT_ALLOWED');

    // Bob applies Alice's code (pending until Bob's first save)
    const bobApply = await request(app)
      .post('/api/referrals/apply')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ code: aliceCode });
    expect(bobApply.statusCode).toBe(201);
    expect(bobApply.body.rewardedNow).toBe(false);
    expect(bobApply.body.appliedReferral.status).toBe('pending');

    // Bob saves ₹20 -> triggers referral reward
    const bobSave = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ amount: 20 });
    expect(bobSave.statusCode).toBe(201);
    expect(bobSave.body.streak.freezeCount).toBe(1);

    const aliceSummary = await request(app)
      .get('/api/referrals')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(aliceSummary.body.stats.rewardedCount).toBe(1);
    expect(aliceSummary.body.stats.freezesEarned).toBe(1);

    const aliceStreak = await Streak.findOne({ userId: alice.user.id }).lean();
    expect(aliceStreak.freezeCount).toBe(1);
  });
});
