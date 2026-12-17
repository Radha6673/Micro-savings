const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Otp, Streak, UserNotification } = require('../src/models');
const firebaseAdmin = require('../src/services/firebaseAdmin');

let mongoServer;

async function loginTestUser(phone = '9876533331') {
  const sendRes = await request(app).post('/api/auth/send-otp').send({ phone });
  const verifyRes = await request(app)
    .post('/api/auth/verify-otp')
    .send({ phone, otp: sendRes.body.devOtp, name: 'Push Tester' });
  return verifyRes.body;
}

describe('Push Notifications API (/api/push)', () => {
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
      Streak.deleteMany({}),
      UserNotification.deleteMany({}),
    ]);
  });

  it('registers token, sends test push via FCM, and prunes invalid tokens', async () => {
    const auth = await loginTestUser();
    const token = auth.accessToken;

    const regRes = await request(app)
      .post('/api/push/register')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: 'fcm_token_valid_123456', platform: 'web' });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.body.registeredDevices).toBe(1);

    await request(app)
      .post('/api/push/register')
      .set('Authorization', `Bearer ${token}`)
      .send({ token: 'fcm_token_stale_123456', platform: 'web' });

    const statusBefore = await request(app)
      .get('/api/push/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusBefore.statusCode).toBe(200);
    expect(statusBefore.body.registeredDevices).toBe(2);

    const cfgSpy = jest.spyOn(firebaseAdmin, 'isFirebaseConfigured').mockReturnValue(true);
    const pushSpy = jest
      .spyOn(firebaseAdmin, 'sendPushToTokens')
      .mockResolvedValueOnce({
        sentCount: 1,
        failureCount: 1,
        invalidTokens: ['fcm_token_stale_123456'],
      });

    const testPushRes = await request(app)
      .post('/api/push/test')
      .set('Authorization', `Bearer ${token}`);
    expect(testPushRes.statusCode).toBe(200);
    expect(testPushRes.body.sent).toBe(true);
    expect(testPushRes.body.pushSentCount).toBe(1);
    expect(pushSpy).toHaveBeenCalledWith(
      expect.arrayContaining(['fcm_token_valid_123456', 'fcm_token_stale_123456']),
      expect.objectContaining({ title: 'MicroSave Reminders Active!' })
    );

    const statusAfterPrune = await request(app)
      .get('/api/push/status')
      .set('Authorization', `Bearer ${token}`);
    expect(statusAfterPrune.body.registeredDevices).toBe(1);

    // Withdrawing notifications consent skips FCM push
    await request(app)
      .patch('/api/me/consents')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'notifications', granted: false });

    const afterWithdraw = await request(app)
      .post('/api/push/test')
      .set('Authorization', `Bearer ${token}`);
    expect(afterWithdraw.statusCode).toBe(200);
    expect(afterWithdraw.body.pushSentCount).toBe(0);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    // Unregister clears remaining device token
    const unregRes = await request(app)
      .delete('/api/push/unregister')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(unregRes.statusCode).toBe(200);
    expect(unregRes.body.registeredDevices).toBe(0);

    cfgSpy.mockRestore();
    pushSpy.mockRestore();
  });
});
