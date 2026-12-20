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
  AdminUser,
  AuditLog,
  AnalyticsEvent,
  Holding,
  HoldingOrder,
} = require('../src/models');
const { ensureAdminDefaults } = require('../src/services/adminBootstrap');
const { generateTotp } = require('../src/utils/totp');

let mongoServer;

async function setupAndLoginSuperAdmin() {
  await ensureAdminDefaults();
  const loginRes = await request(app).post('/api/admin/auth/login').send({
    email: 'admin@microsave.in',
    password: 'AdminPassword123!',
  });
  const code = generateTotp(loginRes.body.manualSecret);
  const confirmRes = await request(app)
    .post('/api/admin/auth/2fa/confirm-setup')
    .send({ tempToken: loginRes.body.tempToken, code });
  return confirmRes.body.accessToken;
}

async function loginRegularUser(phone = '9876577771', name = 'Report Saver') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

describe('Admin Analytics & Daily Acquisition Reports API', () => {
  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
    process.env.JWT_ADMIN_SECRET = 'test_admin_secret';
    process.env.OTP_PROVIDER_KEY = 'dev_mock_otp';
    process.env.ADMIN_BOOTSTRAP_EMAIL = 'admin@microsave.in';
    process.env.ADMIN_BOOTSTRAP_PASSWORD = 'AdminPassword123!';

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
      AdminUser.deleteMany({}),
      AuditLog.deleteMany({}),
      AnalyticsEvent.deleteMany({}),
      Holding.deleteMany({}),
      HoldingOrder.deleteMany({}),
    ]);
  });

  it('returns daily acquisition series, conversion funnel, event counts, and CSV export', async () => {
    const adminToken = await setupAndLoginSuperAdmin();
    const userAuth = await loginRegularUser();
    const userToken = userAuth.accessToken;

    // Create goal + deposit + KYC + holding buy
    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Travel Fund', targetAmount: 2000 });
    const goalId = goalRes.body.goal.id;

    await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 250, goalId });

    await request(app)
      .post('/api/holdings/kyc/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ panNumber: 'ABCDE1234F' });

    await request(app)
      .post('/api/holdings/buy')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ asset: 'gold_mf', amount: 100 });

    const reportRes = await request(app)
      .get('/api/admin/reports/analytics?days=7')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.statusCode).toBe(200);
    expect(reportRes.body.days).toBe(7);
    expect(reportRes.body.dailySeries).toHaveLength(7);
    expect(reportRes.body.summary.totalUsers).toBe(1);
    expect(reportRes.body.summary.periodSignups).toBe(1);
    expect(reportRes.body.summary.periodDepositVolume).toBe(350);
    expect(reportRes.body.summary.signupToSaveRate).toBe(100);

    const kycStage = reportRes.body.conversionFunnel.find(
      (s) => s.stage === 'KYC Verified'
    );
    expect(kycStage.count).toBe(1);

    const eventNames = reportRes.body.eventCounts.map((e) => e.eventName);
    expect(eventNames).toEqual(
      expect.arrayContaining(['signup_completed', 'goal_created', 'save_confirmed'])
    );

    const csvRes = await request(app)
      .get('/api/admin/reports/acquisition/export?days=7')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    const lines = csvRes.text.trim().split('\n');
    expect(lines).toHaveLength(8); // 1 header + 7 days
    expect(lines[0]).toContain('Date (IST),New Signups,Active Savers');

    const audit = await AuditLog.findOne({ action: 'REPORT_EXPORTED' }).lean();
    expect(audit).not.toBeNull();
  });
});
