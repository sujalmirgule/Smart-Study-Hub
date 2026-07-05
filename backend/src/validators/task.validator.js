/**
 * src/validators/task.validator.js
 */
const { z } = require('zod');

const createTaskSchema = z.object({
  title:    z.string().min(1).max(200),
  subject:  z.string().max(100).optional().default('General'),
  due:      z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()).or(z.string().length(0).transform(() => undefined)),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  progress: z.number().int().min(0).max(100).default(0),
});

const updateTaskSchema = z.object({
  title:    z.string().min(1).max(200).optional(),
  subject:  z.string().min(1).max(100).optional(),
  due:      z.string().optional().nullable(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  done:     z.boolean().optional(),
  status:   z.enum(['pending', 'in_progress', 'done']).optional(),
});

module.exports = { createTaskSchema, updateTaskSchema };
