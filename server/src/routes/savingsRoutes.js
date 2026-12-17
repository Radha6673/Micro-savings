const express = require('express');
const { z } = require('zod');
const savingsController = require('../controllers/savingsController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const depositSchema = z.object({
  amount: z.number().positive().max(100000),
  goalId: z.string().min(1).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
  initiatedAt: z.string().datetime({ offset: true }).optional(),
});

const withdrawSchema = z.object({
  amount: z.number().positive().max(100000),
  goalId: z.string().min(1).optional(),
  reason: z.string().trim().max(120).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(['deposit', 'roundup', 'withdraw', 'gold_buy']).optional(),
  goalId: z.string().min(1).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

router.use(requireAuth);
router.post('/deposit', validate(depositSchema), savingsController.deposit);
router.post('/withdraw', validate(withdrawSchema), savingsController.withdraw);
router.get('/history', validate(historyQuerySchema, 'query'), savingsController.history);
router.get('/statement', savingsController.exportStatement);

module.exports = router;
