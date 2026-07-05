/**
 * src/validators/subject.validator.js
 */
const { z } = require('zod');

const createSubjectSchema = z.object({
  name:  z.string().min(1, 'Subject name is required').max(100),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#14d6b8'),
  icon:  z.string().max(10).optional().nullable(),
});

const updateSubjectSchema = createSubjectSchema.partial();

module.exports = { createSubjectSchema, updateSubjectSchema };
