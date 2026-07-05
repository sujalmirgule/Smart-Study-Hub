/**
 * src/validators/exam.validator.js
 */
const { z } = require('zod');

/**
 * Returns true if the date string (YYYY-MM-DD) is today or in the future.
 * Compares against local midnight so today's date is always valid,
 * regardless of timezone offsets (e.g., IST +5:30).
 */
const isNotPastDate = (d) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);          // midnight LOCAL time
  const parsed = new Date(d + 'T00:00:00'); // treat as local midnight
  return parsed >= today;
};

const createExamSchema = z.object({
  subject:  z.string().min(1).max(100),
  date:     z.string().refine(isNotPastDate, { message: 'Exam date must be today or in the future' }),
  icon:     z.string().max(10).optional(),
  prep:     z.number().int().min(0).max(100).default(0),
  chapters: z.number().int().min(0).default(0),
  done:     z.number().int().min(0).default(0),
  topics:   z.array(z.string()).default([]),
}).refine((d) => d.done <= d.chapters, {
  message: 'done chapters cannot exceed total chapters',
  path:    ['done'],
});

const updateExamSchema = z.object({
  subject:  z.string().min(1).max(100).optional(),
  // Allow any date string when updating — the exam date may already be past
  // (e.g., updating prep % after the exam day), so we don't re-validate it.
  date:     z.string().optional(),
  icon:     z.string().max(10).optional(),
  prep:     z.number().int().min(0).max(100).optional(),
  chapters: z.number().int().min(0).optional(),
  done:     z.number().int().min(0).optional(),
  topics:   z.array(z.string()).optional(),
});

module.exports = { createExamSchema, updateExamSchema };
