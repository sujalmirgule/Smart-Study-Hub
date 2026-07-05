/**
 * src/middlewares/validate.middleware.js
 * Strips forbidden fields and validates request body with a Zod schema.
 */
const { errorResponse } = require('../utils/response');

// Fields that must never be accepted from client input
const FORBIDDEN_FIELDS = [
  'id', 'userId', 'createdAt', 'updatedAt',
  'avatar', 'code', 'host', 'days', 'urgency',
  'derivedStatus', 'online',
];

/**
 * Strips forbidden fields from req.body.
 */
const stripForbiddenFields = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    FORBIDDEN_FIELDS.forEach((field) => delete req.body[field]);
  }
  next();
};

/**
 * Creates a validation middleware for a given Zod schema.
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} target
 */
const validate = (schema, target = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[target]);
  if (!result.success) {
    return errorResponse(res, {
      message:    'Invalid input data',
      statusCode: 400,
      error:      'ValidationError',
      details:    result.error.errors.map((e) => ({
        field:   e.path.join('.'),
        message: e.message,
      })),
    });
  }
  req[target] = result.data;
  next();
};

/**
 * Rejects a request with an empty body (for PATCH endpoints).
 */
const requireNonEmptyBody = (req, res, next) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return errorResponse(res, {
      message:    'Request body must not be empty',
      statusCode: 400,
      error:      'ValidationError',
    });
  }
  next();
};

module.exports = { validate, stripForbiddenFields, requireNonEmptyBody };
