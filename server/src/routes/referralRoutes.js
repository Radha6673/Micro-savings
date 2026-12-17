const express = require('express');
const { z } = require('zod');
const referralController = require('../controllers/referralController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const applyReferralSchema = z.object({
  code: z.string().trim().min(4).max(20),
});

router.use(requireAuth);
router.get('/', referralController.getMyReferrals);
router.post('/apply', validate(applyReferralSchema), referralController.applyCode);

module.exports = router;
