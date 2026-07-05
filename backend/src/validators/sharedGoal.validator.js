/**
 * src/validators/sharedGoal.validator.js
 */
const { z } = require('zod');

const createSharedGoalSchema = z.object({
  groupId: z.string().min(1).optional(),
  title:   z.string().min(1).max(200),
  subject: z.string().max(100).optional(),
  icon:    z.string().max(10).optional(),
  color:   z.string().max(20).optional(),
  due:     z.string().max(50).optional(),
});

const updateProgressSchema = z.object({
  pct: z.number().int().min(0).max(100),
});

module.exports = { createSharedGoalSchema, updateProgressSchema };
