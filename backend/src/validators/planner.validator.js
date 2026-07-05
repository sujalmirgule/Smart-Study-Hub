/**
 * src/validators/planner.validator.js
 */
const { z } = require('zod');

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const createPlannerBlockSchema = z.object({
  day:     z.enum(DAYS),
  time:    z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:MM format'),
  subject: z.string().min(1).max(100),
  topic:   z.string().max(200).optional().default(''),
  cls:     z.string().max(50).optional(),
});

const updatePlannerBlockSchema = z.object({
  subject: z.string().min(1).max(100).optional(),
  topic:   z.string().max(200).optional(),
  cls:     z.string().max(50).optional(),
  time:    z.string().regex(/^\d{2}:\d{2}$/).optional(),
  day:     z.enum(DAYS).optional(),
});

module.exports = { createPlannerBlockSchema, updatePlannerBlockSchema };
