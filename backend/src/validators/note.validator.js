/**
 * src/validators/note.validator.js
 */
const { z } = require('zod');

const createNoteSchema = z.object({
  title:  z.string().min(1).max(200),
  body:   z.string().max(10000).default(''),
  pinned: z.boolean().default(false),
  color:  z.string().max(20).default('#14d6b8'),
});

const updateNoteSchema = z.object({
  title:  z.string().min(1).max(200).optional(),
  body:   z.string().max(10000).optional(),
  pinned: z.boolean().optional(),
  color:  z.string().max(20).optional(),
});

module.exports = { createNoteSchema, updateNoteSchema };
