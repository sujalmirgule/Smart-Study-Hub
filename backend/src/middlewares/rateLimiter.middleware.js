/**
 * src/middlewares/rateLimiter.middleware.js
 * Rate limiters for sensitive endpoints.
 */
const rateLimit = require('express-rate-limit');

// Auth login: 50 attempts / 1 minute per IP (dev-friendly)
const authRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max:      50,
  message:  {
    success:    false,
    error:      'TooManyRequests',
    message:    'Too many login attempts. Please try again in a minute.',
    statusCode: 429,
  },
  standardHeaders: true,
  legacyHeaders:   false,
});

// General API: 200 requests / minute per IP
const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max:      200,
  message: {
    success:    false,
    error:      'TooManyRequests',
    message:    'Too many requests. Please slow down.',
    statusCode: 429,
  },
  standardHeaders: true,
  legacyHeaders:   false,
});

module.exports = { authRateLimiter, generalRateLimiter };
