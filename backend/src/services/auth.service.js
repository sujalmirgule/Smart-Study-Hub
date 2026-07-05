/**
 * src/services/auth.service.js
 * Business logic for authentication.
 */
const bcrypt                                         = require('bcryptjs');
const prisma                                         = require('../lib/prisma');
const env                                            = require('../config/env');
const { signAccessToken, signRefreshToken,
        verifyRefreshToken }                         = require('../utils/jwt');

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Derive avatar initials from name
const deriveAvatar = (name) => {
  const parts = name.trim().split(' ');
  return parts.map((p) => p[0]).join('').toUpperCase().slice(0, 2);
};

/**
 * Register a new user and create default settings.
 */
const register = async ({ name, email, password, role, goal, phone, level }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error('Email is already registered');
    err.statusCode = 409;
    err.name = 'ConflictError';
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role:     role || 'Student',
      goal:     goal || null,
      phone:    phone || null,
      level:    level || 'General',
      settings: { create: {} }, // create default settings
    },
    include: { settings: true },
  });

  const tokens = await issueTokens(user.id, user.email);
  return { user: sanitizeUser(user), ...tokens };
};

/**
 * Login an existing user.
 */
const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { settings: true },
  });
  if (!user) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const tokens = await issueTokens(user.id, user.email);
  return { user: sanitizeUser(user), ...tokens };
};

/**
 * Logout — delete the refresh token from DB.
 */
const logout = async (refreshToken) => {
  if (!refreshToken) return;
  await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
};

/**
 * Rotate refresh token — verify old, issue new.
 */
const refresh = async (oldToken) => {
  let payload;
  try {
    payload = verifyRefreshToken(oldToken);
  } catch {
    const err = new Error('Invalid or expired refresh token');
    err.statusCode = 401;
    throw err;
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token: oldToken } });
  if (!stored || stored.expiresAt < new Date()) {
    const err = new Error('Refresh token not found or expired');
    err.statusCode = 401;
    throw err;
  }

  // Delete old, issue new
  await prisma.refreshToken.delete({ where: { token: oldToken } });
  const tokens = await issueTokens(payload.sub, payload.email);
  return tokens;
};

// ─── private helpers ────────────────────────────────────────────────────────

const issueTokens = async (userId, email) => {
  const accessToken  = signAccessToken({ sub: userId, email });
  const refreshToken = signRefreshToken({ sub: userId, email });

  await prisma.refreshToken.create({
    data: {
      token:     refreshToken,
      userId,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  return { accessToken, refreshToken };
};

const sanitizeUser = (user) => {
  const { passwordHash, ...safe } = user;
  safe.avatar = deriveAvatar(user.name);
  return safe;
};

module.exports = { register, login, logout, refresh, sanitizeUser, deriveAvatar };
