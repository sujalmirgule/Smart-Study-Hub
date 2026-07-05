/**
 * src/controllers/schedule.controller.js
 */
const scheduleService                   = require('../services/schedule.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list   = asyncHandler(async (req, res) => {
  const { items, page, limit, total } = await scheduleService.listSchedule(req.user.id, req.query);
  return paginatedResponse(res, { data: items, page, limit, total });
});
const create = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Item added', data: await scheduleService.createItem(req.user.id, req.body), statusCode: 201 });
});
const update = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Item updated', data: await scheduleService.updateItem(req.user.id, req.params.id, req.body) });
});
const remove = asyncHandler(async (req, res) => {
  await scheduleService.deleteItem(req.user.id, req.params.id);
  return successResponse(res, { message: 'Item deleted' });
});

module.exports = { list, create, update, remove };
