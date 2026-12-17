const express = require('express');
const { z } = require('zod');
const mandateController = require('../controllers/mandateController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const upiRegex = /^[\w.-]{2,64}@[a-zA-Z]{2,32}$/;

const createMandateSchema = z.object({
  upiId: z.string().trim().regex(upiRegex, 'Please enter a valid UPI ID (e.g. name@upi)'),
  maxAmount: z.number().min(50).max(15000),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'as_presented']).default('weekly'),
  goalId: z.string().min(1).optional(),
  consentAccepted: z.boolean(),
});

const updateMandateSchema = z.object({
  status: z.enum(['active', 'paused', 'cancelled']).optional(),
  maxAmount: z.number().min(50).max(15000).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'as_presented']).optional(),
  goalId: z.string().nullable().optional(),
  cancelledReason: z.string().trim().max(120).optional(),
});

const debitMandateSchema = z.object({
  amount: z.number().min(1).max(15000),
  goalId: z.string().min(1).optional(),
});

router.use(requireAuth);
router.get('/', mandateController.listMandates);
router.post('/', validate(createMandateSchema), mandateController.createMandate);
router.post('/:id/authorize', mandateController.authorizeMandate);
router.patch('/:id', validate(updateMandateSchema), mandateController.updateMandate);
router.post('/:id/debit', validate(debitMandateSchema), mandateController.debitMandate);

module.exports = router;
