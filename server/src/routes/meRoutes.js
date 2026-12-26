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
      phone: z.string().trim().min(10).max(16).optional(),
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

router.get('/notifications', meController.listMyNotifications);
router.patch('/notifications/:id/read', meController.markNotificationRead);
router.post('/notifications/read-all', meController.markAllNotificationsRead);

router.get('/push/status', meController.getPushStatus);
router.post(
  '/push/register',
  validate(
    z.object({
      token: z.string().trim().min(10).max(512),
      platform: z.enum(['web', 'android', 'ios']).optional(),
    })
  ),
  meController.registerPushToken
);
router.delete(
  '/push/unregister',
  validate(
    z.object({
      token: z.string().trim().min(10).max(512).optional(),
    })
  ),
  meController.unregisterPushToken
);
router.post('/push/test', meController.sendTestPush);

router.post(
  '/analytics/events',
  validate(
    z.object({
      eventName: z.string().trim().min(2).max(60),
      sessionId: z.string().max(80).optional(),
      platform: z.string().max(20).optional(),
      language: z.enum(['en', 'hi']).optional(),
      properties: z.record(z.unknown()).optional(),
    })
  ),
  meController.recordAnalyticsEvent
);

module.exports = router;
