const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);
router.get('/dashboard', dashboardController.getDashboard);
router.get('/milestones', dashboardController.getMilestones);

module.exports = router;
