const express = require('express');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { requireAdminAuth, requireRole } = require('../middleware/adminAuth');
const { ADMIN_ROLES } = require('../models/AdminUser');
const adminAuthController = require('../controllers/adminAuthController');
const adminDashboardController = require('../controllers/adminDashboardController');
const adminUserController = require('../controllers/adminUserController');
const adminTransactionController = require('../controllers/adminTransactionController');
const adminMilestoneController = require('../controllers/adminMilestoneController');
const adminNotificationController = require('../controllers/adminNotificationController');
const adminContentController = require('../controllers/adminContentController');
const adminCmsController = require('../controllers/adminCmsController');
const adminFeedbackController = require('../controllers/adminFeedbackController');
const adminConfigController = require('../controllers/adminConfigController');
const adminManagementController = require('../controllers/adminManagementController');

const router = express.Router();

// Auth & Google Authenticator 2FA
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const twoFactorSchema = z.object({
  tempToken: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, 'Enter 6-digit Google Authenticator code'),
});

router.post('/auth/login', validate(loginSchema), adminAuthController.login);
router.post(
  '/auth/2fa/confirm-setup',
  validate(twoFactorSchema),
  adminAuthController.confirmTwoFactorSetup
);
router.post(
  '/auth/2fa/verify',
  validate(twoFactorSchema),
  adminAuthController.verifyTwoFactorLogin
);
router.post('/auth/dev-demo-login', adminAuthController.devDemoLogin);

// All routes below require authenticated admin with 2FA enabled
router.use(requireAdminAuth);

router.get('/auth/me', adminAuthController.me);
router.post('/auth/refresh', adminAuthController.refreshSession);
router.post('/auth/logout', adminAuthController.logout);

// Dashboard (all roles)
router.get('/dashboard', adminDashboardController.getAdminDashboard);

// Analytics & Daily Acquisition Reports
router.get(
  '/reports/analytics',
  requireRole('ops', 'finance', 'support', 'compliance'),
  validate(
    z.object({
      days: z.coerce.number().int().min(1).max(90).default(30),
    }),
    'query'
  ),
  adminDashboardController.getAnalyticsReports
);
router.get(
  '/reports/acquisition/export',
  requireRole('ops', 'finance', 'compliance'),
  validate(
    z.object({
      days: z.coerce.number().int().min(1).max(90).default(30),
    }),
    'query'
  ),
  adminDashboardController.exportDailyAcquisitionCsv
);

// User Management
router.get(
  '/users',
  requireRole('ops', 'support', 'compliance'),
  adminUserController.listUsers
);
router.get(
  '/users/:id',
  requireRole('ops', 'support', 'compliance'),
  adminUserController.getUserDetail
);
router.post(
  '/users/:id/unmask',
  requireRole('support', 'compliance'),
  validate(z.object({ reason: z.string().trim().min(3).max(300) })),
  adminUserController.unmaskUserPii
);
router.patch(
  '/users/:id/status',
  requireRole('ops', 'support', 'compliance'),
  validate(
    z.object({
      status: z.enum(['active', 'suspended']),
      reason: z.string().trim().max(300).optional(),
    })
  ),
  adminUserController.updateUserStatus
);

// Transactions
router.get(
  '/transactions',
  requireRole('ops', 'support', 'compliance', 'finance'),
  adminTransactionController.listTransactions
);

// Milestones & Rewards
router.get(
  '/milestones',
  requireRole('ops', 'support'),
  adminMilestoneController.listMilestones
);
router.post(
  '/milestones',
  requireRole('ops'),
  validate(
    z.object({
      code: z.string().trim().min(2).max(50),
      title: z.string().trim().min(2).max(100),
      description: z.string().max(300).optional(),
      badge: z.string().max(16).optional(),
      rewardType: z.enum(['badge', 'bonus', 'level']).optional(),
      rewardAmount: z.number().min(0).optional(),
      rewardBudget: z.number().min(0).optional(),
      isActive: z.boolean().optional(),
      rule: z.object({
        type: z.enum(['total_saved', 'streak', 'goal_progress', 'goal_completed']),
        min: z.number().min(1).optional(),
        days: z.number().int().min(1).optional(),
        percent: z.number().min(1).max(100).optional(),
        count: z.number().int().min(1).optional(),
      }),
    })
  ),
  adminMilestoneController.createMilestone
);
router.patch(
  '/milestones/:id',
  requireRole('ops'),
  validate(
    z.object({
      title: z.string().trim().min(2).max(100).optional(),
      description: z.string().max(300).optional(),
      badge: z.string().max(16).optional(),
      rewardType: z.enum(['badge', 'bonus', 'level']).optional(),
      rewardAmount: z.number().min(0).optional(),
      rewardBudget: z.number().min(0).optional(),
      isActive: z.boolean().optional(),
      rule: z
        .object({
          type: z.enum(['total_saved', 'streak', 'goal_progress', 'goal_completed']),
          min: z.number().min(1).optional(),
          days: z.number().int().min(1).optional(),
          percent: z.number().min(1).max(100).optional(),
          count: z.number().int().min(1).optional(),
        })
        .optional(),
    })
  ),
  adminMilestoneController.updateMilestone
);

// Notifications
router.get(
  '/notifications',
  requireRole('ops', 'support', 'content'),
  adminNotificationController.listNotifications
);
router.post(
  '/notifications/templates',
  requireRole('ops', 'content'),
  validate(
    z.object({
      code: z.string().trim().min(2).max(60),
      titleEn: z.string().trim().min(1).max(120),
      titleHi: z.string().trim().max(120).optional(),
      bodyEn: z.string().trim().min(1).max(500),
      bodyHi: z.string().trim().max(500).optional(),
      channel: z.enum(['push', 'sms', 'both']).optional(),
      segment: z.enum(['all', 'active', 'inactive_3d', 'streak_active']).optional(),
      isActive: z.boolean().optional(),
    })
  ),
  adminNotificationController.createTemplate
);
router.patch(
  '/notifications/templates/:id',
  requireRole('ops', 'content'),
  adminNotificationController.updateTemplate
);
router.post(
  '/notifications/send',
  requireRole('ops', 'content'),
  validate(
    z.object({
      templateId: z.string().min(1),
      language: z.enum(['en', 'hi']).optional(),
      segment: z.enum(['all', 'active', 'inactive_3d', 'streak_active']).optional(),
      scheduledFor: z.string().datetime({ offset: true }).optional(),
    })
  ),
  adminNotificationController.sendOrScheduleNotification
);

// Content & Dynamic CMS
const CONTENT_TYPES = [
  'faq',
  'help',
  'legal',
  'service',
  'blog',
  'partner',
  'testimonial',
  'career',
  'media',
];

const mediaUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => !v || /^https?:\/\//i.test(v) || v.startsWith('/'),
    'Media URL must start with http://, https://, or /'
  )
  .optional()
  .or(z.literal(''));

router.get(
  '/content',
  requireRole('content', 'compliance', 'support', 'ops'),
  adminContentController.listContent
);
router.post(
  '/content',
  requireRole('content', 'compliance', 'ops'),
  validate(
    z.object({
      type: z.enum(CONTENT_TYPES),
      slug: z.string().trim().min(2).max(100),
      title: z.string().trim().min(2).max(180),
      summary: z.string().trim().max(400).optional(),
      body: z.string().trim().min(1),
      category: z.string().trim().max(80).optional(),
      imageUrl: mediaUrlSchema,
      videoUrl: mediaUrlSchema,
      meta: z.record(z.unknown()).optional(),
      version: z.string().trim().max(20).optional(),
      isPublished: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
    })
  ),
  adminContentController.createContent
);
router.patch(
  '/content/:id',
  requireRole('content', 'compliance', 'ops'),
  validate(
    z.object({
      type: z.enum(CONTENT_TYPES).optional(),
      title: z.string().trim().min(2).max(180).optional(),
      summary: z.string().trim().max(400).optional(),
      body: z.string().trim().min(1).optional(),
      category: z.string().trim().max(80).optional(),
      imageUrl: mediaUrlSchema,
      videoUrl: mediaUrlSchema,
      meta: z.record(z.unknown()).optional(),
      version: z.string().trim().max(20).optional(),
      isPublished: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
    })
  ),
  adminContentController.updateContent
);
router.delete(
  '/content/:id',
  requireRole('content', 'compliance', 'ops'),
  adminContentController.deleteContent
);

// Dynamic Site Config, Banners, Careers Applications & Contact Inquiries
const siteBannerSchema = z.object({
  title: z.string().trim().max(200).optional(),
  subtitle: z.string().trim().max(500).optional(),
  bannerImageUrl: mediaUrlSchema,
  videoUrl: mediaUrlSchema,
});

router.get(
  '/cms/site',
  requireRole('content', 'ops', 'support', 'compliance'),
  adminCmsController.getSiteConfig
);
router.patch(
  '/cms/site',
  requireRole('content', 'ops', 'compliance'),
  validate(
    z.object({
      companyName: z.string().trim().min(1).max(80).optional(),
      tagline: z.string().trim().max(180).optional(),
      vision: z.string().trim().max(1000).optional(),
      mission: z.string().trim().max(1000).optional(),
      background: z.string().trim().max(2000).optional(),
      homeHero: z
        .object({
          badge: z.string().trim().max(120).optional(),
          headline: z.string().trim().max(200).optional(),
          subheadline: z.string().trim().max(500).optional(),
          ctaText: z.string().trim().max(80).optional(),
          bannerImageUrl: mediaUrlSchema,
          promoVideoUrl: mediaUrlSchema,
        })
        .optional(),
      usps: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(120),
            description: z.string().trim().min(1).max(400),
          })
        )
        .max(12)
        .optional(),
      achievements: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(80),
            value: z.string().trim().min(1).max(40),
          })
        )
        .max(12)
        .optional(),
      journey: z
        .array(
          z.object({
            year: z.string().trim().min(1).max(40),
            title: z.string().trim().min(1).max(120),
            description: z.string().trim().min(1).max(400),
          })
        )
        .max(15)
        .optional(),
      team: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(80),
            role: z.string().trim().min(1).max(80),
            bio: z.string().trim().max(400).optional(),
            imageUrl: mediaUrlSchema,
          })
        )
        .max(20)
        .optional(),
      contact: z
        .object({
          email: z.string().trim().email().optional(),
          phone: z.string().trim().max(30).optional(),
          address: z.string().trim().max(300).optional(),
          supportHours: z.string().trim().max(120).optional(),
          mapUrl: mediaUrlSchema,
        })
        .optional(),
      pageBanners: z.record(siteBannerSchema).optional(),
    })
  ),
  adminCmsController.updateSiteConfig
);
router.get(
  '/cms/applications',
  requireRole('ops', 'support', 'content'),
  adminCmsController.listJobApplications
);
router.patch(
  '/cms/applications/:id',
  requireRole('ops', 'support'),
  validate(
    z.object({
      status: z.enum(['new', 'shortlisted', 'interviewing', 'rejected', 'hired']).optional(),
      adminNote: z.string().trim().max(500).optional(),
    })
  ),
  adminCmsController.updateJobApplication
);
router.get(
  '/cms/inquiries',
  requireRole('ops', 'support', 'content'),
  adminCmsController.listContactInquiries
);
router.patch(
  '/cms/inquiries/:id',
  requireRole('ops', 'support'),
  validate(
    z.object({
      status: z.enum(['new', 'in_progress', 'resolved']).optional(),
      adminNote: z.string().trim().max(500).optional(),
    })
  ),
  adminCmsController.updateContactInquiry
);

// Customer Feedback
router.get(
  '/feedback',
  requireRole('ops', 'support', 'content'),
  adminFeedbackController.listFeedback
);
router.patch(
  '/feedback/:id',
  requireRole('ops', 'support'),
  validate(
    z.object({
      status: z.enum(['new', 'in_review', 'resolved', 'closed']).optional(),
      adminNote: z.string().trim().max(500).optional(),
    })
  ),
  adminFeedbackController.updateFeedback
);

// Config & Feature Flags
router.get(
  '/config',
  requireRole('ops', 'support', 'compliance'),
  adminConfigController.getConfig
);
router.patch(
  '/config',
  requireRole('ops'),
  validate(
    z.object({
      minSaveAmount: z.number().min(1).optional(),
      maxSaveAmount: z.number().min(1).optional(),
      maxDailySaveAmount: z.number().min(1).optional(),
      maxActiveGoals: z.number().int().min(1).max(20).optional(),
      roundupThreshold: z.number().min(10).optional(),
      remindersEnabled: z.boolean().optional(),
      streakFreezeEnabled: z.boolean().optional(),
      maintenanceMode: z.boolean().optional(),
    })
  ),
  adminConfigController.updateConfig
);

// Audit Logs
router.get(
  '/audit-logs',
  requireRole('compliance', 'ops', 'finance'),
  adminManagementController.listAuditLogs
);
router.get(
  '/audit-logs/export',
  requireRole('compliance'),
  adminManagementController.exportAuditLogs
);

// RBAC Admin Management (super_admin only via requireRole check)
router.get('/admins', requireRole(), adminManagementController.listAdmins);
router.post(
  '/admins',
  requireRole(),
  validate(
    z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().email(),
      password: z.string().min(8),
      role: z.enum(ADMIN_ROLES),
      sessionTimeoutMinutes: z.number().int().min(5).max(480).optional(),
    })
  ),
  adminManagementController.createAdmin
);
router.patch(
  '/admins/:id',
  requireRole(),
  validate(
    z.object({
      role: z.enum(ADMIN_ROLES).optional(),
      isActive: z.boolean().optional(),
      sessionTimeoutMinutes: z.number().int().min(5).max(480).optional(),
      resetTwoFactor: z.boolean().optional(),
    })
  ),
  adminManagementController.updateAdmin
);

module.exports = router;
