const express = require('express');
const { z } = require('zod');
const feedbackController = require('../controllers/feedbackController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { otpRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const submitFeedbackSchema = z.object({
  category: z.enum(['bug', 'feature', 'ux', 'payment', 'general']).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  npsScore: z.number().int().min(0).max(10).nullable().optional(),
  message: z.string().trim().min(5, 'Please write at least 5 characters').max(2000),
  contactEmail: z.string().trim().email().or(z.literal('')).optional(),
  page: z.string().trim().max(120).optional(),
  platform: z.enum(['web', 'android', 'ios']).optional(),
});

router.post(
  '/',
  otpRateLimiter,
  optionalAuth,
  validate(submitFeedbackSchema),
  feedbackController.submitFeedback
);
router.get('/my', requireAuth, feedbackController.listMyFeedback);

module.exports = router;
