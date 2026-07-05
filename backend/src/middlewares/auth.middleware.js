/**
 * src/middlewares/auth.middleware.js
 * JWT-based auth protection for routes.
 */
const { verifyAccessToken } = require('../utils/jwt');
const { errorResponse }     = require('../utils/response');

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, {
        message:    'No token provided',
        statusCode: 401,
        error:      'Unauthorized',
      });
    }

    const token   = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    req.user = { id: decoded.sub, email: decoded.email };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return errorResponse(res, {
        message:    'Token expired',
        statusCode: 401,
        error:      'TokenExpired',
      });
    }
    return errorResponse(res, {
      message:    'Invalid token',
      statusCode: 401,
      error:      'Unauthorized',
    });
  }
};

module.exports = { authenticate };
