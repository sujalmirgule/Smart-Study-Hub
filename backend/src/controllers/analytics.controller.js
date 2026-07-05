/**
 * src/controllers/analytics.controller.js
 */
const analyticsService      = require('../services/analytics.service');
const { successResponse }   = require('../utils/response');
const asyncHandler          = require('../utils/asyncHandler');

const weekly         = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await analyticsService.getWeekly(req.user.id) });
});
const subjects       = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await analyticsService.getSubjects(req.user.id) });
});
const streak         = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await analyticsService.getStreak(req.user.id) });
});
const heatmap        = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await analyticsService.getHeatmap(req.user.id) });
});
const completionRate = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await analyticsService.getCompletionRate(req.user.id) });
});

module.exports = { weekly, subjects, streak, heatmap, completionRate };
