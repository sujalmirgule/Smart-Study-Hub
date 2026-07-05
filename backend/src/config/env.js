/**
 * src/config/env.js
 * Validates and exports environment variables using Zod.
 */
const { z } = require('zod');
require('dotenv').config();

const envSchema = z.object({
  PORT:                  z.string().default('5000'),
  NODE_ENV:              z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL:          z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET:     z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET:    z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN:z.string().default('7d'),
  CORS_ORIGIN:           z.string().default('http://localhost:5173'),
  BCRYPT_ROUNDS:         z.string().transform(Number).default('12'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.format());
  process.exit(1);
}

module.exports = parsed.data;
