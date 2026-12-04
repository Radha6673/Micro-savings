const express = require('express');
const { z } = require('zod');
const meController = require('../controllers/meController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.get('/help/articles', meController.listPublicHelpArticles);

router.use(requireAuth);

router.get('/me', meController.getProfile);
router.patch(
  '/me',
  validate(
    z.object({
      name: z.string().trim().min(2).max(60).optional(),
      language: z.enum(['en', 'hi']).optional(),
      reminder: z
        .object({
          time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          enabled: z.boolean().optional(),
          categories: z
            .object({
              reminders: z.boolean().optional(),
              promotional: z.boolean().optional(),
            })
            .optional(),
        })
        .optional(),
    })
  ),
  meController.updateProfile
);

router.get('/me/consents', meController.getConsents);
router.patch(
  '/me/consents',
  validate(
    z.object({
      type: z.enum(['terms', 'privacy', 'sms_reading', 'notifications', 'data_sharing']),
      granted: z.boolean(),
      version: z.string().max(20).optional(),
    })
  ),
  meController.updateConsent
);

module.exports = router;
