/**
 * src/utils/response.js
 * Consistent API response helpers.
 */

const successResponse = (res, { message = 'Success', data = null, statusCode = 200 } = {}) => {
  return res.status(statusCode).json({
    success:    true,
    message,
    data,
  });
};

const paginatedResponse = (res, { data, page, limit, total }) => {
  const totalPages = Math.ceil(total / limit);
  return res.status(200).json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext:  page < totalPages,
      hasPrev:  page > 1,
    },
  });
};

const errorResponse = (res, { message = 'Something went wrong', statusCode = 500, error = 'InternalServerError', details = null } = {}) => {
  const body = {
    success:    false,
    error,
    message,
    statusCode,
  };
  if (details) body.details = details;
  return res.status(statusCode).json(body);
};

module.exports = { successResponse, paginatedResponse, errorResponse };
