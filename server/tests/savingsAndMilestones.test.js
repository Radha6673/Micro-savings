const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const {
  User,
  Goal,
  Transaction,
  Streak,
  Milestone,
  UserMilestone,
} = require('../src/models');
const { updateStreak } = require('../src/services/milestoneEngine');

let mongoServer;

async function loginUser(phone, name = 'Test User') {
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
    Goal.deleteMany({}),
    Transaction.deleteMany({}),
    Streak.deleteMany({}),
    Milestone.deleteMany({}),
    UserMilestone.deleteMany({}),
  ]);
});

describe('Goals, Savings, Milestones & Dashboard APIs', () => {
  it('supports goals CRUD and isolates goals per user', async () => {
    const authA = await loginUser('9876500001', 'Riya');
    const authB = await loginUser('9876500002', 'Kabir');

    const createRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${authA.accessToken}`)
      .send({ title: 'Bike', targetAmount: 1000 });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.goal.title).toBe('Bike');
    expect(createRes.body.goal.progressPercent).toBe(0);

    const listB = await request(app)
      .get('/api/goals')
      .set('Authorization', `Bearer ${authB.accessToken}`);
    expect(listB.statusCode).toBe(200);
    expect(listB.body.goals).toHaveLength(0);

    const patchB = await request(app)
      .patch(`/api/goals/${createRes.body.goal.id}`)
      .set('Authorization', `Bearer ${authB.accessToken}`)
      .send({ title: 'Stolen' });
    expect(patchB.statusCode).toBe(404);

    const patchA = await request(app)
      .patch(`/api/goals/${createRes.body.goal.id}`)
      .set('Authorization', `Bearer ${authA.accessToken}`)
      .send({ status: 'paused' });
    expect(patchA.statusCode).toBe(200);
    expect(patchA.body.goal.status).toBe('paused');
  });

  it('handles deposits, idempotency replay, goal completion, milestones and dashboard', async () => {
    const auth = await loginUser('9876500003', 'Ananya');

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ title: 'Emergency Fund', targetAmount: 1000 });
    const goalId = goalRes.body.goal.id;

    // 1. First deposit: 500 (50% of goal + SAVED_500 + FIRST_SAVE)
    const dep1 = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ amount: 500, goalId, idempotencyKey: 'dep-key-1' });

    expect(dep1.statusCode).toBe(201);
    expect(dep1.body.totalSaved).toBe(500);
    expect(dep1.body.goal.progressPercent).toBe(50);
    expect(dep1.body.goal.nudge).toContain('50%');
    expect(dep1.body.streak.currentStreak).toBe(1);

    const unlockedCodes1 = dep1.body.newlyUnlocked.map((m) => m.code);
    expect(unlockedCodes1).toEqual(
      expect.arrayContaining(['FIRST_SAVE', 'SAVED_500', 'GOAL_50_PERCENT'])
    );

    // 2. Idempotent replay does not double-credit
    const replay = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ amount: 500, goalId, idempotencyKey: 'dep-key-1' });

    expect(replay.statusCode).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);

    // 3. Second deposit same day: 500 (completes goal + SAVED_1000, streak stays 1)
    const dep2 = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ amount: 500, goalId, idempotencyKey: 'dep-key-2' });

    expect(dep2.statusCode).toBe(201);
    expect(dep2.body.totalSaved).toBe(1000);
    expect(dep2.body.goal.status).toBe('completed');
    expect(dep2.body.streak.currentStreak).toBe(1);
    expect(dep2.body.newlyUnlocked.map((m) => m.code)).toEqual(
      expect.arrayContaining(['SAVED_1000', 'GOAL_COMPLETED'])
    );

    // 4. Dashboard summary
    const dashRes = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.totalSaved).toBe(1000);
    expect(dashRes.body.todaySaved).toBe(1000);
    expect(dashRes.body.level.name).toBe('Builder');
    expect(dashRes.body.recentTransactions).toHaveLength(2);
    expect(dashRes.body.unlockedMilestonesCount).toBe(7);

    // 5. History, CSV statement & Milestones endpoints
    const historyRes = await request(app)
      .get('/api/savings/history')
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.transactions).toHaveLength(2);
    expect(historyRes.body.pagination.total).toBe(2);

    const statementRes = await request(app)
      .get('/api/savings/statement')
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(statementRes.statusCode).toBe(200);
    expect(statementRes.headers['content-type']).toContain('text/csv');

    const milestonesRes = await request(app)
      .get('/api/milestones')
      .set('Authorization', `Bearer ${auth.accessToken}`);
    expect(milestonesRes.statusCode).toBe(200);
    expect(milestonesRes.body.milestones).toHaveLength(15);
    expect(milestonesRes.body.milestones.filter((m) => m.achieved)).toHaveLength(7);
  });

  it('enforces max 5 active goals and updates user language/reminder profile', async () => {
    const auth = await loginUser('9876500005', 'Neha');

    for (let i = 1; i <= 5; i += 1) {
      const g = await request(app)
        .post('/api/goals')
        .set('Authorization', `Bearer ${auth.accessToken}`)
        .send({ title: `Goal ${i}`, targetAmount: 1000 });
      expect(g.statusCode).toBe(201);
    }

    const sixth = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ title: 'Goal 6', targetAmount: 1000 });
    expect(sixth.statusCode).toBe(409);
    expect(sixth.body.error.code).toBe('GOAL_LIMIT_REACHED');

    const mePatch = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${auth.accessToken}`)
      .send({ language: 'hi', reminder: { time: '21:00', enabled: true } });
    expect(mePatch.statusCode).toBe(200);
    expect(mePatch.body.user.language).toBe('hi');
  });

  it('tracks multi-day streaks accurately and resets after missed day', async () => {
    const auth = await loginUser('9876500004', 'Vikram');
    const userId = auth.user.id;

    const day1 = new Date('2026-11-01T10:00:00+05:30');
    const day1Later = new Date('2026-11-01T21:00:00+05:30');
    const day2 = new Date('2026-11-02T09:00:00+05:30');
    const day3 = new Date('2026-11-03T18:00:00+05:30');
    const day5 = new Date('2026-11-05T10:00:00+05:30');

    let streak = await updateStreak(userId, day1);
    expect(streak.currentStreak).toBe(1);

    streak = await updateStreak(userId, day1Later);
    expect(streak.currentStreak).toBe(1);

    streak = await updateStreak(userId, day2);
    expect(streak.currentStreak).toBe(2);

    streak = await updateStreak(userId, day3);
    expect(streak.currentStreak).toBe(3);
    expect(streak.longestStreak).toBe(3);

    streak = await updateStreak(userId, day5);
    expect(streak.currentStreak).toBe(1);
    expect(streak.longestStreak).toBe(3);
  });
});
