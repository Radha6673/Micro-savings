const express = require('express');
const { z } = require('zod');
const cmsController = require('../controllers/cmsController');
const { validate } = require('../middleware/validate');
const { otpRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//i.test(v), 'URL must start with http:// or https://')
  .optional()
  .or(z.literal(''));

const careerApplySchema = z.object({
  careerId: z.string().min(1).optional(),
  roleTitle: z.string().trim().min(2).max(140),
  applicantName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  portfolioUrl: optionalUrl,
  resumeUrl: optionalUrl,
  coverLetter: z.string().trim().max(3000).optional(),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(5).max(3000),
});

router.get('/site', cmsController.getPublicSite);
router.get('/blog/:slug', cmsController.getBlogPost);
router.post('/careers/apply', otpRateLimiter, validate(careerApplySchema), cmsController.applyForCareer);
router.post('/contact', otpRateLimiter, validate(contactSchema), cmsController.submitContactInquiry);

module.exports = router;
