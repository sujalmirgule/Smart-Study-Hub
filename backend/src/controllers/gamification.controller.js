/**
 * src/controllers/gamification.controller.js
 */
const gamService      = require('../services/gamification.service');
const { successResponse } = require('../utils/response');
const asyncHandler    = require('../utils/asyncHandler');

const summary        = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await gamService.getSummary(req.user.id) });
});

const stats          = asyncHandler(async (req, res) => {
  const s = await gamService.getOrCreateStats(req.user.id);
  return successResponse(res, { data: { ...s, levelInfo: gamService.getLevelInfo(s.totalXp) } });
});

const achievements   = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await gamService.getAchievements(req.user.id) });
});

const dailyQuests    = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await gamService.getDailyQuests(req.user.id) });
});

const weeklyQuests   = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await gamService.getWeeklyQuests(req.user.id) });
});

const claimQuest     = asyncHandler(async (req, res) => {
  const result = await gamService.claimQuest(req.user.id, req.params.questId);
  return successResponse(res, { message: 'Quest reward claimed!', data: result });
});

module.exports = { summary, stats, achievements, dailyQuests, weeklyQuests, claimQuest };
