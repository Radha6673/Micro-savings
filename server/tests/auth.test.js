const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Streak, Otp } = require('../src/models');
const firebaseAdmin = require('../src/services/firebaseAdmin');

let mongoServer;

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
    Streak.deleteMany({}),
    Otp.deleteMany({}),
  ]);
});

describe('Auth API (/api/auth)', () => {
  it('completes send-otp -> verify-otp -> me -> refresh rotation -> logout flow', async () => {
    // 1. Send OTP
    const sendRes = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '9876543210' });

    expect(sendRes.statusCode).toBe(200);
    expect(sendRes.body.phone).toBe('+919876543210');
    expect(sendRes.body.devOtp).toMatch(/^\d{6}$/);

    // 2. Reject wrong OTP
    const badVerify = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '9876543210', otp: '000000' });
    expect(badVerify.statusCode).toBe(401);

    // 3. Verify valid OTP
    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '+919876543210', otp: sendRes.body.devOtp, name: 'Aarav' });

    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.user.phone).toBe('+919876543210');
    expect(verifyRes.body.user.name).toBe('Aarav');
    expect(verifyRes.body.accessToken).toBeTruthy();
    expect(verifyRes.body.refreshToken).toBeTruthy();

    // Verify Streak document initialized
    const streak = await Streak.findOne({ userId: verifyRes.body.user.id });
    expect(streak).not.toBeNull();
    expect(streak.currentStreak).toBe(0);

    // 4. Protected route /me rejects without token
    const unauthMe = await request(app).get('/api/auth/me');
    expect(unauthMe.statusCode).toBe(401);

    // 5. Protected route /me succeeds with accessToken
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.phone).toBe('+919876543210');

    // 6. Refresh rotates tokens and invalidates old refresh token
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: verifyRes.body.refreshToken });

    expect(refreshRes.statusCode).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
    expect(refreshRes.body.refreshToken).toBeTruthy();
    expect(refreshRes.body.refreshToken).not.toBe(verifyRes.body.refreshToken);

    // Reusing old refresh token must fail
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: verifyRes.body.refreshToken });
    expect(reuseRes.statusCode).toBe(401);

    // After reuse detection, even the rotated token is revoked
    const postReuseRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: refreshRes.body.refreshToken });
    expect(postReuseRes.statusCode).toBe(401);
  });

  it('rejects invalid phone numbers on send-otp', async () => {
    const res = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '1234567890' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PHONE');
  });

  it('blocks OTP after 5 failed attempts', async () => {
    await request(app).post('/api/auth/send-otp').send({ phone: '9876543210' });

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phone: '9876543210', otp: '111111' });
      expect(attempt.statusCode).toBe(401);
    }

    const sixth = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '9876543210', otp: '111111' });
    expect(sixth.statusCode).toBe(429);
    expect(sixth.body.error.code).toBe('OTP_MAX_ATTEMPTS');
  });

  it('revokes refresh token on logout', async () => {
    const sendRes = await request(app)
      .post('/api/auth/send-otp')
      .send({ phone: '9876543211' });

    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ phone: '9876543211', otp: sendRes.body.devOtp });

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`);
    expect(logoutRes.statusCode).toBe(200);

    const refreshAfterLogout = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: verifyRes.body.refreshToken });
    expect(refreshAfterLogout.statusCode).toBe(401);
  });

  it('logs in via /api/auth/firebase and creates user + streak', async () => {
    const spy = jest
      .spyOn(firebaseAdmin, 'verifyFirebaseIdToken')
      .mockResolvedValueOnce({ phone_number: '+919876543212', uid: 'fb_uid_1' });

    const res = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_valid_firebase_id_token', name: 'Priya' });

    expect(res.statusCode).toBe(200);
    expect(res.body.user.phone).toBe('+919876543212');
    expect(res.body.user.name).toBe('Priya');
    expect(res.body.user.isNew).toBe(true);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();

    const streak = await Streak.findOne({ userId: res.body.user.id });
    expect(streak).not.toBeNull();

    spy.mockRestore();
  });

  it('rejects /api/auth/firebase when token has invalid phone or server is unconfigured', async () => {
    const unconfiguredRes = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_token_without_config' });
    expect(unconfiguredRes.statusCode).toBe(503);
    expect(unconfiguredRes.body.error.code).toBe('FIREBASE_NOT_CONFIGURED');

    const spy = jest
      .spyOn(firebaseAdmin, 'verifyFirebaseIdToken')
      .mockResolvedValueOnce({ phone_number: '+14155551234', uid: 'fb_us_user' });

    const invalidPhoneRes = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_token_non_indian_phone' });
    expect(invalidPhoneRes.statusCode).toBe(400);
    expect(invalidPhoneRes.body.error.code).toBe('INVALID_PHONE');

    spy.mockRestore();
  });

  it('logs in multiple Google & Email Link users without phone, links optional phone via /me, and blocks unverified email', async () => {
    const spy = jest.spyOn(firebaseAdmin, 'verifyFirebaseIdToken');

    // 1. Unverified email rejected
    spy.mockResolvedValueOnce({
      uid: 'fb_unverified',
      email: 'unverified@example.com',
      email_verified: false,
      firebase: { sign_in_provider: 'password' },
    });
    const unverifiedRes = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_unverified_token' });
    expect(unverifiedRes.statusCode).toBe(401);
    expect(unverifiedRes.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // 2. First Google user without phone
    spy.mockResolvedValueOnce({
      uid: 'fb_google_1',
      email: 'ananya@gmail.com',
      email_verified: true,
      name: 'Ananya',
      firebase: { sign_in_provider: 'google.com' },
    });
    const google1 = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_google_1' });
    expect(google1.statusCode).toBe(200);
    expect(google1.body.user.email).toBe('ananya@gmail.com');
    expect(google1.body.user.phone).toBeNull();
    expect(google1.body.user.authProvider).toBe('google');
    expect(google1.body.user.isNew).toBe(true);

    // 3. Second Email-Link user without phone (sparse unique index allows multiple null/missing phones)
    spy.mockResolvedValueOnce({
      uid: 'fb_email_2',
      email: 'rohan@example.com',
      email_verified: true,
      firebase: { sign_in_provider: 'emailLink' },
    });
    const email2 = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_email_2', name: 'Rohan' });
    expect(email2.statusCode).toBe(200);
    expect(email2.body.user.email).toBe('rohan@example.com');
    expect(email2.body.user.phone).toBeNull();
    expect(email2.body.user.authProvider).toBe('email');
    expect(email2.body.user.isNew).toBe(true);

    // 4. Returning Google user logs into existing account
    spy.mockResolvedValueOnce({
      uid: 'fb_google_1',
      email: 'ananya@gmail.com',
      email_verified: true,
      firebase: { sign_in_provider: 'google.com' },
    });
    const googleAgain = await request(app)
      .post('/api/auth/firebase')
      .send({ idToken: 'mock_google_again' });
    expect(googleAgain.statusCode).toBe(200);
    expect(googleAgain.body.user.id).toBe(google1.body.user.id);
    expect(googleAgain.body.user.isNew).toBe(false);

    // 5. Google user can optionally link Indian mobile number via PATCH /api/me
    const linkPhone = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${google1.body.accessToken}`)
      .send({ phone: '9876543288' });
    expect(linkPhone.statusCode).toBe(200);
    expect(linkPhone.body.user.phone).toBe('+919876543288');

    // 6. Second user cannot claim already linked phone number
    const dupPhone = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${email2.body.accessToken}`)
      .send({ phone: '9876543288' });
    expect(dupPhone.statusCode).toBe(409);
    expect(dupPhone.body.error.code).toBe('PHONE_ALREADY_IN_USE');

    spy.mockRestore();
  });
});
