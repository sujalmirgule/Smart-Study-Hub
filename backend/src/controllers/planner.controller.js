/**
 * src/controllers/planner.controller.js
 */
const plannerService        = require('../services/planner.service');
const { successResponse }   = require('../utils/response');
const asyncHandler          = require('../utils/asyncHandler');

const get    = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await plannerService.getPlanner(req.user.id) });
});
const create = asyncHandler(async (req, res) => {
  const block = await plannerService.createBlock(req.user.id, req.body);
  return successResponse(res, { message: 'Block added', data: block, statusCode: 201 });
});
const update = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Block updated', data: await plannerService.updateBlock(req.user.id, req.params.id, req.body) });
});
const remove = asyncHandler(async (req, res) => {
  await plannerService.deleteBlock(req.user.id, req.params.id);
  return successResponse(res, { message: 'Block deleted' });
});

module.exports = { get, create, update, remove };
