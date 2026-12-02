const express = require('express');
const { z } = require('zod');
const goalController = require('../controllers/goalController');
const { requireAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(100),
  targetAmount: z.number().positive().max(10000000),
  deadline: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
});

const listGoalsQuerySchema = z.object({
  status: z.enum(['active', 'completed', 'paused']).optional(),
});

const updateGoalSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    targetAmount: z.number().positive().max(10000000).optional(),
    deadline: z
      .string()
      .datetime({ offset: true })
      .or(z.string().date())
      .nullable()
      .optional(),
    status: z.enum(['active', 'completed', 'paused']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

router.use(requireAuth);
router.post('/', validate(createGoalSchema), goalController.createGoal);
router.get('/', validate(listGoalsQuerySchema, 'query'), goalController.listGoals);
router.patch('/:id', validate(updateGoalSchema), goalController.updateGoal);

module.exports = router;
