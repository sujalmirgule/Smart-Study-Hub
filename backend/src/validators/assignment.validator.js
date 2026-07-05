/**
 * src/validators/assignment.validator.js
 */
const { z } = require('zod');

const createAssignmentSchema = z.object({
  title:          z.string().min(1, 'Title is required').max(200),
  subject:        z.string().min(1).max(100).optional().default('General'),
  subjectId:      z.string().optional().nullable(),
  description:    z.string().max(1000).optional().nullable(),
  assignedDate:   z.string().optional().nullable(),
  dueDate:        z.string().optional().nullable(),
  status:         z.enum(['pending', 'submitted', 'graded', 'missed']).optional().default('pending'),
  submissionType: z.string().max(100).optional().nullable(),
  marksTotal:     z.number().positive().optional().nullable(),
  marksScored:    z.number().min(0).optional().nullable(),
  notes:          z.string().max(2000).optional().nullable(),
});

const updateAssignmentSchema = createAssignmentSchema.partial();

module.exports = { createAssignmentSchema, updateAssignmentSchema };
