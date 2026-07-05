/**
 * src/validators/focusSession.validator.js
 */
const { z } = require('zod');

const createFocusSessionSchema = z.object({
  subject:        z.string().max(100).optional().default('General'),
  mins:           z.number().int().min(1).max(480),
  mode:           z.string().max(50).default('Pomodoro'),
  date:           z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  topic:          z.string().max(200).optional(),
  plannedMinutes: z.number().int().min(1).max(480).optional(),
  distractionCount: z.number().int().min(0).optional(),
  distracted:     z.boolean().optional(),
});

const startSessionSchema = z.object({
  subject:        z.string().max(100).optional().default('General'),
  mode:           z.string().max(50).default('pomodoro'),
  plannedMinutes: z.number().int().min(1).max(480).optional(),
  topic:          z.string().max(200).optional(),
});

module.exports = { createFocusSessionSchema, startSessionSchema };
