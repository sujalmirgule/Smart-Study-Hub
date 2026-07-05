/**
 * src/middlewares/error.middleware.js
 * Global error handler for Express.
 */
const { errorResponse } = require('../utils/response');

// Handle Prisma-specific errors
const handlePrismaError = (err, res) => {
  if (err.code === 'P2002') {
    const field = err.meta?.target?.join(', ') || 'field';
    return errorResponse(res, {
      message:    `A record with this ${field} already exists`,
      statusCode: 409,
      error:      'ConflictError',
    });
  }
  if (err.code === 'P2025') {
    return errorResponse(res, {
      message:    'Record not found',
      statusCode: 404,
      error:      'NotFoundError',
    });
  }
  return null;
};

const globalErrorHandler = (err, req, res, _next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  // Handle Prisma errors
  if (err.code && err.code.startsWith('P')) {
    const handled = handlePrismaError(err, res);
    if (handled) return handled;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return errorResponse(res, {
      message:    'Invalid or expired token',
      statusCode: 401,
      error:      'Unauthorized',
    });
  }

  // Handle known HTTP errors with a statusCode
  if (err.statusCode) {
    return errorResponse(res, {
      message:    err.message,
      statusCode: err.statusCode,
      error:      err.name || 'Error',
    });
  }

  // Generic fallback
  return errorResponse(res, {
    message:    'Internal server error',
    statusCode: 500,
    error:      'InternalServerError',
  });
};

const notFoundHandler = (req, res) => {
  return errorResponse(res, {
    message:    `Route ${req.method} ${req.path} not found`,
    statusCode: 404,
    error:      'NotFoundError',
  });
};

module.exports = { globalErrorHandler, notFoundHandler };
