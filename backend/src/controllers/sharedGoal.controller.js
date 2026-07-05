/**
 * src/controllers/sharedGoal.controller.js
 */
const goalService                       = require('../services/sharedGoal.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list           = asyncHandler(async (req, res) => {
  const { goals, page, limit, total } = await goalService.listGoals(req.user.id, req.query);
  return paginatedResponse(res, { data: goals, page, limit, total });
});
const create         = asyncHandler(async (req, res) => {
  const goal = await goalService.createGoal(req.user.id, req.body);
  return successResponse(res, { message: 'Goal created', data: goal, statusCode: 201 });
});
const updateProgress = asyncHandler(async (req, res) => {
  const goal = await goalService.updateProgress(req.user.id, req.params.id, req.body.pct);
  return successResponse(res, { message: 'Progress updated', data: goal });
});
const remove         = asyncHandler(async (req, res) => {
  await goalService.deleteGoal(req.user.id, req.params.id);
  return successResponse(res, { message: 'Goal deleted' });
});

module.exports = { list, create, updateProgress, remove };
