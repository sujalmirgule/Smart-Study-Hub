/**
 * src/validators/user.validator.js
 */
const { z } = require('zod');

const updateUserSchema = z.object({
  name:  z.string().min(2).max(100).optional(),
  role:  z.string().max(100).optional(),
  goal:  z.string().max(200).optional(),
  phone: z.string().max(20).optional(),
  level: z.string().max(100).optional(),
});

const updateSettingsSchema = z.object({
  dailyGoalHours:    z.number().int().min(1).max(24).optional(),
  dailyGoalSessions: z.number().int().min(1).max(50).optional(),
  weeklyTargetHours: z.number().int().min(1).max(168).optional(),
  notifications:     z.boolean().optional(),
  reminders:         z.boolean().optional(),
  examAlerts:        z.boolean().optional(),
  weeklyReport:      z.boolean().optional(),
  focusDND:          z.boolean().optional(),
});

module.exports = { updateUserSchema, updateSettingsSchema };
