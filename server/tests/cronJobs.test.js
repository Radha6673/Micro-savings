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
  UserNotification,
  AnalyticsEvent,
  AppConfig,
} = require('../src/models');
const { evaluateNightlyStreaks } = require('../src/jobs/streakJob');
const { runDailyReminders, runWeeklySummary } = require('../src/jobs/reminderJob');
const { runDataRetention } = require('../src/jobs/retentionJob');

let mongoServer;

async function loginUser(phone, name = 'User') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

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
    UserNotification.deleteMany({}),
    AnalyticsEvent.deleteMany({}),
    AppConfig.deleteMany({}),
  ]);
});

describe('Step 4: Cron Jobs, Notifications, Goal Detail & Analytics', () => {
  it('consumes freeze token on missed day and resets streak when freezes are 0', async () => {
    const authA = await loginUser('9876510001', 'FreezeUser');
    const authB = await loginUser('9876510002', 'ResetUser');

    const twoDaysAgo = new Date('2026-12-01T15:00:00+05:30');
    const checkTime = new Date('2026-12-03T00:05:00+05:30');

    await Streak.findOneAndUpdate(
      { userId: authA.user.id },
      { currentStreak: 7, longestStreak: 7, freezeCount: 1, lastSavedDate: twoDaysAgo }
    );
    await Streak.findOneAndUpdate(
      { userId: authB.user.id },
      { currentStreak: 4, longestStreak: 4, freezeCount: 0, lastSavedDate: twoDaysAgo }
    );

    const res = await evaluateNightlyStreaks(checkTime);
    expect(res.frozenCount).toBe(1);
    expect(res.resetCount).toBe(1);

    const streakA = await Streak.findOne({ userId: authA.user.id });
    expect(streakA.currentStreak).toBe(7);
    expect(streakA.freezeCount).toBe(0);

    const streakB = await Streak.findOne({ userId: authB.user.id });
    expect(streakB.currentStreak).toBe(0);
    expect(streakB.streakBrokenAt).not.toBeNull();
  });

  it('sends daily reminders only to users who have not saved today and respects quiet hours', async () => {
    const authSaved = await loginUser('9876510003', 'SavedToday');
    const authPending = await loginUser('9876510004', 'NotSaved');

    await User.findByIdAndUpdate(authPending.user.id, {
      'reminder.time': '20:00',
      'reminder.enabled': true,
    });

    await Transaction.create({
      userId: authSaved.user.id,
      amount: 20,
      type: 'deposit',
      status: 'completed',
      createdAt: new Date('2026-12-04T10:00:00+05:30'),
    });

    const quietRes = await runDailyReminders(new Date('2026-12-04T23:00:00+05:30'));
    expect(quietRes.skipped).toBe('QUIET_HOURS');

    const eveningRes = await runDailyReminders(new Date('2026-12-04T20:05:00+05:30'));
    expect(eveningRes.sent).toBe(1);

    const notifsPending = await UserNotification.find({ userId: authPending.user.id });
    expect(notifsPending).toHaveLength(1);
    expect(notifsPending[0].code).toBe('N-03');

    const notifsSaved = await UserNotification.find({ userId: authSaved.user.id });
    expect(notifsSaved).toHaveLength(0);
  });

  it('sends weekly summary and cleans up old OTPs', async () => {
    const auth = await loginUser('9876510005', 'WeeklyUser');
    await Transaction.create({
      userId: auth.user.id,
      amount: 150,
      type: 'deposit',
      status: 'completed',
      createdAt: new Date('2026-12-04T12:00:00+05:30'),
    });

    const summaryRes = await runWeeklySummary(new Date('2026-12-06T19:00:00+05:30'));
    expect(summaryRes.sent).toBe(1);

    await Otp.create({
      phone: '+919876510005',
      otpHash: 'oldhash',
      expiresAt: new Date('2026-12-01T00:00:00Z'),
      used: true,
    });
    const retention = await runDataRetention(new Date('2026-12-05T02:00:00+05:30'));
    expect(retention.deletedOtps).toBeGreaterThanOrEqual(1);
  });

  it('supports GET /api/goals/:id, /api/notifications, and anonymized analytics', async () => {
    const auth = await loginUser('9876510006', 'DetailUser');

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ title: 'Laptop', targetAmount: 20000, template: 'phone' });
    const goalId = goalRes.body.goal.id;

    await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ amount: 100, goalId });

    const detailRes = await request(app)
      .get(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.goal.savedAmount).toBe(100);
    expect(detailRes.body.transactions).toHaveLength(1);

    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(notifRes.statusCode).toBe(200);
    expect(notifRes.body.notifications.length).toBeGreaterThan(0);

    const analyticsRes = await request(app)
      .post('/api/analytics/events')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ eventName: 'onboarding_step_viewed', properties: { step: 3 } });
    expect(analyticsRes.statusCode).toBe(201);

    const events = await AnalyticsEvent.find({}).lean();
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events[0].userHash).not.toBe(auth.user.id);
  });
});
