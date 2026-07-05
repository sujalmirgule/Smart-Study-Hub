/**
 * src/validators/group.validator.js
 */
const { z } = require('zod');

const createGroupSchema = z.object({
  name:   z.string().min(1).max(100),
  icon:   z.string().max(10).optional(),
  avatar: z.string().max(20).optional(),
});

const inviteMemberSchema = z.object({
  userId: z.string().optional(),
  email:  z.string().email().optional(),
}).refine((d) => d.userId || d.email, {
  message: 'Provide either userId or email',
});

module.exports = { createGroupSchema, inviteMemberSchema };
