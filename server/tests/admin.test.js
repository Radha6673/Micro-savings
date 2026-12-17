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
  AdminUser,
  AuditLog,
  AppConfig,
  NotificationTemplate,
  NotificationLog,
  ContentItem,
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

  return {
    token: confirmRes.body.accessToken,
    secret: loginRes.body.manualSecret,
    admin: confirmRes.body.admin,
  };
}

async function loginRegularUser(phone, name = 'User') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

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
    Goal.deleteMany({}),
    Transaction.deleteMany({}),
    Streak.deleteMany({}),
    Milestone.deleteMany({}),
    UserMilestone.deleteMany({}),
    AdminUser.deleteMany({}),
    AuditLog.deleteMany({}),
    AppConfig.deleteMany({}),
    NotificationTemplate.deleteMany({}),
    NotificationLog.deleteMany({}),
    ContentItem.deleteMany({}),
  ]);
});

describe('Admin Panel MVP API (/api/admin)', () => {
  it('completes Google Authenticator 2FA setup on first login and requires TOTP on subsequent logins', async () => {
    await ensureAdminDefaults();

    const firstLogin = await request(app).post('/api/admin/auth/login').send({
      email: 'admin@microsave.in',
      password: 'AdminPassword123!',
    });

    expect(firstLogin.statusCode).toBe(200);
    expect(firstLogin.body.status).toBe('2FA_SETUP_REQUIRED');
    expect(firstLogin.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(firstLogin.body.manualSecret).toBeTruthy();

    const badConfirm = await request(app)
      .post('/api/admin/auth/2fa/confirm-setup')
      .send({ tempToken: firstLogin.body.tempToken, code: '000000' });
    expect(badConfirm.statusCode).toBe(401);

    const validCode = generateTotp(firstLogin.body.manualSecret);
    const confirmRes = await request(app)
      .post('/api/admin/auth/2fa/confirm-setup')
      .send({ tempToken: firstLogin.body.tempToken, code: validCode });

    expect(confirmRes.statusCode).toBe(200);
    expect(confirmRes.body.accessToken).toBeTruthy();
    expect(confirmRes.body.admin.twoFactorEnabled).toBe(true);

    // Subsequent login requires 2FA verify
    const secondLogin = await request(app).post('/api/admin/auth/login').send({
      email: 'admin@microsave.in',
      password: 'AdminPassword123!',
    });
    expect(secondLogin.statusCode).toBe(200);
    expect(secondLogin.body.status).toBe('2FA_REQUIRED');

    const verifyRes = await request(app)
      .post('/api/admin/auth/2fa/verify')
      .send({
        tempToken: secondLogin.body.tempToken,
        code: generateTotp(firstLogin.body.manualSecret),
      });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.accessToken).toBeTruthy();
  });

  it('enforces RBAC roles, suspends/reactivates users, and records audit logs', async () => {
    const superAdmin = await setupAndLoginSuperAdmin();

    // Create a Support admin
    const createSupport = await request(app)
      .post('/api/admin/admins')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        name: 'Support Rep',
        email: 'support@microsave.in',
        password: 'SupportPassword1!',
        role: 'support',
      });
    expect(createSupport.statusCode).toBe(201);

    // Login Support admin with 2FA
    const supLogin = await request(app).post('/api/admin/auth/login').send({
      email: 'support@microsave.in',
      password: 'SupportPassword1!',
    });
    const supConfirm = await request(app)
      .post('/api/admin/auth/2fa/confirm-setup')
      .send({
        tempToken: supLogin.body.tempToken,
        code: generateTotp(supLogin.body.manualSecret),
      });
    const supportToken = supConfirm.body.accessToken;

    // Support cannot update config (ops/super_admin only)
    const forbiddenConfig = await request(app)
      .patch('/api/admin/config')
      .set('Authorization', `Bearer ${supportToken}`)
      .send({ minSaveAmount: 50 });
    expect(forbiddenConfig.statusCode).toBe(403);

    // Create regular user and deposit
    const userAuth = await loginRegularUser('9876541111', 'Meera');
    await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${userAuth.accessToken}`)
      .send({ amount: 100 });

    // Support can search & inspect timeline
    const usersList = await request(app)
      .get('/api/admin/users?q=9876541111')
      .set('Authorization', `Bearer ${supportToken}`);
    expect(usersList.statusCode).toBe(200);
    expect(usersList.body.users).toHaveLength(1);

    const detail = await request(app)
      .get(`/api/admin/users/${userAuth.user.id}`)
      .set('Authorization', `Bearer ${supportToken}`);
    expect(detail.statusCode).toBe(200);
    expect(detail.body.user.phone).toBe('+9198XXXX11');
    expect(detail.body.timeline.length).toBeGreaterThanOrEqual(2);

    // Unmask requires reason and logs audit entry
    const unmaskRes = await request(app)
      .post(`/api/admin/users/${userAuth.user.id}/unmask`)
      .set('Authorization', `Bearer ${supportToken}`)
      .send({ reason: 'Verify support ticket #101' });
    expect(unmaskRes.statusCode).toBe(200);
    expect(unmaskRes.body.phone).toBe('+919876541111');

    // Suspend requires reason
    const badSuspend = await request(app)
      .patch(`/api/admin/users/${userAuth.user.id}/status`)
      .set('Authorization', `Bearer ${supportToken}`)
      .send({ status: 'suspended' });
    expect(badSuspend.statusCode).toBe(400);

    // Issue an OTP before suspension to also test verify-otp enforcement
    const preSuspendOtp = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '9876541111' });

    // Suspend succeeds & blocks user login (both send-otp and verify-otp)
    const suspendRes = await request(app)
      .patch(`/api/admin/users/${userAuth.user.id}/status`)
      .set('Authorization', `Bearer ${supportToken}`)
      .send({ status: 'suspended', reason: 'Suspicious activity' });
    expect(suspendRes.statusCode).toBe(200);
    expect(suspendRes.body.user.status).toBe('suspended');

    const blockedSend = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '9876541111' });
    expect(blockedSend.statusCode).toBe(403);
    expect(blockedSend.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const blockedVerify = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '9876541111', otp: preSuspendOtp.body.devOtp });
    expect(blockedVerify.statusCode).toBe(403);
    expect(blockedVerify.body.error.code).toBe('ACCOUNT_SUSPENDED');

    // Audit log captured actions
    const logs = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(logs.statusCode).toBe(200);
    expect(logs.body.logs.some((l) => l.action === 'USER_SUSPENDED')).toBe(true);
  });

  it('supports dynamic milestones, config limits, notifications, content, and dashboard KPIs', async () => {
    const superAdmin = await setupAndLoginSuperAdmin();

    // Update config save limits
    const cfgRes = await request(app)
      .patch('/api/admin/config')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ minSaveAmount: 20, maxSaveAmount: 5000, roundupThreshold: 200 });
    expect(cfgRes.statusCode).toBe(200);
    expect(cfgRes.body.config.minSaveAmount).toBe(20);

    // Create dynamic milestone without deploy
    const msRes = await request(app)
      .post('/api/admin/milestones')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        code: 'SAVED_250',
        title: 'Quarter K',
        description: 'Save ₹250 total',
        badge: '✨',
        rewardType: 'bonus',
        rewardAmount: 10,
        rewardBudget: 100,
        rule: { type: 'total_saved', min: 250 },
      });
    expect(msRes.statusCode).toBe(201);

    // User deposit below minSaveAmount fails
    const userAuth = await loginRegularUser('9876542222', 'Rohan');
    const lowDeposit = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${userAuth.accessToken}`)
      .send({ amount: 10 });
    expect(lowDeposit.statusCode).toBe(422);
    expect(lowDeposit.body.error.code).toBe('LIMIT_EXCEEDED');

    // User deposit >= 250 unlocks dynamic milestone
    const okDeposit = await request(app)
      .post('/api/savings/deposit')
      .set('Authorization', `Bearer ${userAuth.accessToken}`)
      .send({ amount: 250 });
    expect(okDeposit.statusCode).toBe(201);
    expect(okDeposit.body.newlyUnlocked.map((m) => m.code)).toContain('SAVED_250');

    // Notifications template + send
    const tplRes = await request(app)
      .post('/api/admin/notifications/templates')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        code: 'DAILY_NUDGE',
        titleEn: 'Save ₹20 today',
        titleHi: 'Aaj ₹20 bachayein',
        bodyEn: 'Keep your streak alive!',
        bodyHi: 'Apni streak jaari rakhein!',
        segment: 'all',
      });
    expect(tplRes.statusCode).toBe(201);

    const sendNotif = await request(app)
      .post('/api/admin/notifications/send')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ templateId: tplRes.body.template.id, language: 'hi' });
    expect(sendNotif.statusCode).toBe(201);
    expect(sendNotif.body.log.status).toBe('sent');
    expect(sendNotif.body.log.recipientCount).toBe(1);

    // Content item CRUD
    const contentRes = await request(app)
      .post('/api/admin/content')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({
        type: 'legal',
        slug: 'privacy-policy',
        title: 'Privacy Policy',
        body: 'DPDP Act 2023 compliant policy.',
        version: '1.1',
      });
    expect(contentRes.statusCode).toBe(201);

    // Admin Dashboard KPIs
    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.kpis.totalUsers).toBe(1);
    expect(dashRes.body.kpis.totalSaved).toBe(250);
    expect(dashRes.body.kpis.activeStreaks).toBe(1);
  });
});
