/**
 * src/validators/room.validator.js
 */
const { z } = require('zod');

const createRoomSchema = z.object({
  name:    z.string().min(1).max(100),
  subject: z.string().min(1).max(100),
  max:     z.number().int().min(2).max(50).default(10),
});

const joinRoomSchema = z.object({
  code: z.string().min(1).max(20),
});

module.exports = { createRoomSchema, joinRoomSchema };
