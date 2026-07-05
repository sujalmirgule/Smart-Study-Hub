/**
 * src/controllers/alert.controller.js
 */
const alertService                      = require('../services/alert.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list   = asyncHandler(async (req, res) => {
  const { alerts, page, limit, total } = await alertService.listAlerts(req.user.id, req.query);
  return paginatedResponse(res, { data: alerts, page, limit, total });
});
const remove = asyncHandler(async (req, res) => {
  await alertService.dismissAlert(req.user.id, req.params.id);
  return successResponse(res, { message: 'Alert dismissed' });
});

module.exports = { list, remove };
