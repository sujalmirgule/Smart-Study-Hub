/**
 * src/controllers/notification.controller.js
 */
const notifService        = require('../services/notification.service');
const { successResponse } = require('../utils/response');
const asyncHandler        = require('../utils/asyncHandler');

const list     = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await notifService.listNotifications(req.user.id, req.query) });
});

const markRead = asyncHandler(async (req, res) => {
  const n = await notifService.markRead(req.user.id, req.params.id);
  return successResponse(res, { data: n });
});

const readAll  = asyncHandler(async (req, res) => {
  const r = await notifService.markAllRead(req.user.id);
  return successResponse(res, { message: `Marked ${r.updated} read`, data: r });
});

const remove   = asyncHandler(async (req, res) => {
  await notifService.deleteNotification(req.user.id, req.params.id);
  return successResponse(res, { message: 'Notification deleted' });
});

module.exports = { list, markRead, readAll, remove };
