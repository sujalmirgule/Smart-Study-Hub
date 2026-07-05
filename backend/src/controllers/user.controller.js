/**
 * src/controllers/user.controller.js
 */
const userService           = require('../services/user.service');
const { successResponse }   = require('../utils/response');
const asyncHandler          = require('../utils/asyncHandler');

const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getMe(req.user.id);
  return successResponse(res, { data: user });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await userService.updateMe(req.user.id, req.body);
  return successResponse(res, { message: 'Profile updated', data: user });
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await userService.getSettings(req.user.id);
  return successResponse(res, { data: settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await userService.updateSettings(req.user.id, req.body);
  return successResponse(res, { message: 'Settings updated', data: settings });
});

const pingUsage = asyncHandler(async (req, res) => {
  await userService.pingUsage(req.user.id, req.body);
  return successResponse(res, { message: 'Usage pinged' });
});

module.exports = { getMe, updateMe, getSettings, updateSettings, pingUsage };
