const express = require('express');
const { z } = require('zod');
const holdingController = require('../controllers/holdingController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const kycSchema = z.object({
  panNumber: z.string().trim().min(10).max(10),
  fullName: z.string().trim().min(2).max(80).optional(),
});

const buySchema = z.object({
  asset: z.enum(['gold_mf', 'gold_digital']),
  amount: z.number().min(1).max(100000),
  riskDisclosureAccepted: z.boolean().optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

const redeemSchema = z.object({
  asset: z.enum(['gold_mf', 'gold_digital']),
  units: z.number().positive().max(100000),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

router.use(requireAuth);
router.get('/', holdingController.getHoldings);
router.post('/kyc/verify', validate(kycSchema), holdingController.verifyKyc);
router.post('/buy', validate(buySchema), holdingController.buy);
router.post('/redeem', validate(redeemSchema), holdingController.redeem);
router.post('/reconcile', holdingController.reconcile);

module.exports = router;
