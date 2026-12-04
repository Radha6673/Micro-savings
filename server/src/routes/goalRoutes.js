const express = require('express');
const { z } = require('zod');
const goalController = require('../controllers/goalController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createGoalSchema = z.object({
  title: z.string().trim().min(2).max(40),
  targetAmount: z.number().min(100).max(1000000),
  template: z.enum(['phone', 'bike', 'emergency', 'trip', 'custom']).optional(),
  isDefault: z.boolean().optional(),
  deadline: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
});

const listGoalsQuerySchema = z.object({
  status: z.enum(['active', 'completed', 'paused', 'archived']).optional(),
});

const updateGoalSchema = z
  .object({
    title: z.string().trim().min(2).max(40).optional(),
    targetAmount: z.number().min(100).max(1000000).optional(),
    template: z.enum(['phone', 'bike', 'emergency', 'trip', 'custom']).optional(),
    isDefault: z.boolean().optional(),
    deadline: z
      .string()
      .datetime({ offset: true })
      .or(z.string().date())
      .nullable()
      .optional(),
    status: z.enum(['active', 'completed', 'paused', 'archived']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

router.use(requireAuth);
router.post('/', validate(createGoalSchema), goalController.createGoal);
router.get('/', validate(listGoalsQuerySchema, 'query'), goalController.listGoals);
router.get('/:id', goalController.getGoalDetail);
router.patch('/:id', validate(updateGoalSchema), goalController.updateGoal);

module.exports = router;
