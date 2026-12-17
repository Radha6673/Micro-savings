const express = require('express');
const { z } = require('zod');
const roundupController = require('../controllers/roundupController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const updateSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  roundTo: z.union([z.literal(10), z.literal(50), z.literal(100)]).optional(),
  sweepThreshold: z.number().min(10).max(5000).optional(),
  autoSweep: z.boolean().optional(),
  defaultGoalId: z.string().nullable().optional(),
});

const simulateSpendSchema = z.object({
  spendAmount: z.number().positive().max(100000),
  merchant: z.string().trim().min(1).max(60).optional(),
  goalId: z.string().min(1).optional(),
});

const sweepSchema = z.object({
  goalId: z.string().min(1).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

router.use(requireAuth);
router.get('/', roundupController.getRoundups);
router.patch('/settings', validate(updateSettingsSchema), roundupController.updateSettings);
router.post('/simulate', validate(simulateSpendSchema), roundupController.simulateSpend);
router.post('/sweep', validate(sweepSchema), roundupController.sweepNow);

module.exports = router;
