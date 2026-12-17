const express = require('express');
const { z } = require('zod');
const paymentController = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createOrderSchema = z.object({
  amount: z.number().min(1).max(100000),
  goalId: z.string().min(1).optional(),
});

const verifyPaymentSchema = z.object({
  orderId: z.string().trim().min(1),
  paymentId: z.string().trim().min(1).optional(),
  signature: z.string().trim().min(1).optional(),
});

router.post('/webhook/razorpay', paymentController.handleRazorpayWebhook);

router.use(requireAuth);
router.get('/config', paymentController.getConfig);
router.post('/upi/order', validate(createOrderSchema), paymentController.createUpiOrder);
router.post('/upi/verify', validate(verifyPaymentSchema), paymentController.verifyUpiPayment);

module.exports = router;
