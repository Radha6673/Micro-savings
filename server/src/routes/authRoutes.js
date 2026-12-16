const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { validate } = require('../middleware/validate');
const { otpRateLimiter } = require('../middleware/rateLimit');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const sendOtpSchema = z.object({
  phone: z.string().min(10).max(16),
});

const verifyOtpSchema = z.object({
  phone: z.string().min(10).max(16),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  name: z.string().trim().min(1).max(80).optional(),
  language: z.enum(['en', 'hi']).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const firebaseLoginSchema = z.object({
  idToken: z.string().min(10),
  name: z.string().trim().min(1).max(80).optional(),
  language: z.enum(['en', 'hi']).optional(),
});

router.post('/send-otp', otpRateLimiter, validate(sendOtpSchema), authController.sendOtp);
router.post('/verify-otp', otpRateLimiter, validate(verifyOtpSchema), authController.verifyOtp);
router.post('/firebase', otpRateLimiter, validate(firebaseLoginSchema), authController.firebaseLogin);
router.post('/refresh', validate(refreshSchema), authController.refresh);
router.post('/dev-demo-login', authController.devDemoLogin);
router.get('/me', requireAuth, authController.me);
router.post('/logout', requireAuth, authController.logout);
router.post('/logout-all', requireAuth, authController.logoutAll);

module.exports = router;
