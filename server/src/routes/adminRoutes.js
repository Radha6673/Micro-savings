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

// Content (FAQs, Help, Legal)
router.get(
  '/content',
  requireRole('content', 'compliance', 'support'),
  adminContentController.listContent
);
router.post(
  '/content',
  requireRole('content', 'compliance'),
  validate(
    z.object({
      type: z.enum(['faq', 'help', 'legal']),
      slug: z.string().trim().min(2).max(80),
      title: z.string().trim().min(2).max(160),
      body: z.string().trim().min(1),
      version: z.string().trim().max(20).optional(),
      isPublished: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
    })
  ),
  adminContentController.createContent
);
router.patch(
  '/content/:id',
  requireRole('content', 'compliance'),
  adminContentController.updateContent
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
