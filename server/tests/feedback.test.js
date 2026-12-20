const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const {
  User,
  Otp,
  Streak,
  AdminUser,
  AuditLog,
  Feedback,
  UserNotification,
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

async function loginRegularUser(phone = '9876566661', name = 'Feedback User') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name });
  return verifyRes.body;
}

describe('Customer Feedback Collection API (/api/feedback & /api/admin/feedback)', () => {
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
      Streak.deleteMany({}),
      AdminUser.deleteMany({}),
      AuditLog.deleteMany({}),
      Feedback.deleteMany({}),
      UserNotification.deleteMany({}),
    ]);
  });

  it('collects user and visitor feedback, lists in admin, and notifies user on resolution', async () => {
    const userAuth = await loginRegularUser();
    const adminToken = await setupAndLoginSuperAdmin();

    // Validation rejects short message
    const badRes = await request(app)
      .post('/api/feedback')
      .send({ message: 'hi' });
    expect(badRes.statusCode).toBe(400);

    // Anonymous visitor feedback
    const anonRes = await request(app)
      .post('/api/feedback')
      .send({
        category: 'ux',
        rating: 4,
        contactEmail: 'visitor@example.com',
        message: 'Home page looks very clean and easy to understand.',
      });
    expect(anonRes.statusCode).toBe(201);
    expect(anonRes.body.feedback.status).toBe('new');

    // Authenticated user feedback
    const userRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', `Bearer ${userAuth.accessToken}`)
      .send({
        category: 'feature',
        rating: 5,
        message: 'Please add dark mode and monthly savings goal summary.',
        page: '/dashboard',
      });
    expect(userRes.statusCode).toBe(201);
    const feedbackId = userRes.body.feedback.id;

    // User can view their own feedback history
    const myRes = await request(app)
      .get('/api/feedback/my')
      .set('Authorization', `Bearer ${userAuth.accessToken}`);
    expect(myRes.statusCode).toBe(200);
    expect(myRes.body.feedback).toHaveLength(1);

    // Admin lists all feedback with masked phone and summary stats
    const adminList = await request(app)
      .get('/api/admin/feedback')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.statusCode).toBe(200);
    expect(adminList.body.summary.totalAll).toBe(2);
    expect(adminList.body.summary.newCount).toBe(2);
    expect(adminList.body.summary.avgRating).toBe(4.5);

    const userItem = adminList.body.feedback.find((f) => f.id === feedbackId);
    expect(userItem.userPhone).toContain('XXXX');

    // Admin resolves feedback with response note
    const resolveRes = await request(app)
      .patch(`/api/admin/feedback/${feedbackId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        adminNote: 'Monthly summary is on our roadmap!',
      });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.body.feedback.status).toBe('resolved');

    // Verify AuditLog and UserNotification created
    const [audit, notif] = await Promise.all([
      AuditLog.findOne({ action: 'FEEDBACK_UPDATED', targetId: feedbackId }).lean(),
      UserNotification.findOne({
        userId: userAuth.user.id,
        code: 'FEEDBACK_RESOLVED',
      }).lean(),
    ]);
    expect(audit).not.toBeNull();
    expect(notif).not.toBeNull();
    expect(notif.body).toContain('Monthly summary is on our roadmap!');
  });
});
