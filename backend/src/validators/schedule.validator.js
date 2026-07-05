/**
 * src/validators/schedule.validator.js
 */
const { z } = require('zod');

const createScheduleItemSchema = z.object({
  time:    z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:MM format'),
  subject: z.string().max(100).optional().default('General'),
  topic:   z.string().max(200).optional().default(''),
  tag:     z.string().max(10).optional().default(''),
  status:  z.enum(['done', 'active', 'upcoming', 'break']).default('upcoming'),
  day:     z.string().max(20).optional(),
});

const updateScheduleItemSchema = z.object({
  time:    z.string().regex(/^\d{2}:\d{2}$/).optional(),
  subject: z.string().min(1).max(100).optional(),
  topic:   z.string().max(200).optional(),
  tag:     z.string().max(10).optional(),
  status:  z.enum(['done', 'active', 'upcoming', 'break']).optional(),
  day:     z.string().max(20).optional(),
});

module.exports = { createScheduleItemSchema, updateScheduleItemSchema };
