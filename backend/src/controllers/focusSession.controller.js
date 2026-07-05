/**
 * src/controllers/focusSession.controller.js
 * Updated for start/stop/complete pattern.
 */
const focusService                          = require('../services/focusSession.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                          = require('../utils/asyncHandler');

const list     = asyncHandler(async (req, res) => {
  const { sessions, page, limit, total } = await focusService.listSessions(req.user.id, req.query);
  return paginatedResponse(res, { data: sessions, page, limit, total });
});

// POST /api/focus-sessions — direct log (legacy + frontend compat)
const create   = asyncHandler(async (req, res) => {
  const s = await focusService.createSession(req.user.id, req.body);
  return successResponse(res, { message: 'Focus session logged', data: s, statusCode: 201 });
});

// POST /api/focus-sessions/start
const start    = asyncHandler(async (req, res) => {
  const s = await focusService.startSession(req.user.id, req.body);
  return successResponse(res, { message: 'Focus session started', data: s, statusCode: 201 });
});

// POST /api/focus-sessions/:id/stop
const stop     = asyncHandler(async (req, res) => {
  const result = await focusService.stopSession(req.user.id, req.params.id, req.body);
  if (result.discarded) {
    return successResponse(res, { message: result.reason, data: result });
  }
  return successResponse(res, { message: 'Session stopped and saved', data: result });
});

// POST /api/focus-sessions/:id/complete
const complete = asyncHandler(async (req, res) => {
  const result = await focusService.completeSession(req.user.id, req.params.id);
  return successResponse(res, { message: 'Session completed', data: result });
});

// GET /api/focus-sessions/stats
const stats    = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await focusService.getStats(req.user.id) });
});

// GET /api/focus-sessions/weekly
const weekly   = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await focusService.getWeeklyBreakdown(req.user.id) });
});

const remove   = asyncHandler(async (req, res) => {
  await focusService.deleteSession(req.user.id, req.params.id);
  return successResponse(res, { message: 'Session deleted' });
});

module.exports = { list, create, start, stop, complete, stats, weekly, remove };
