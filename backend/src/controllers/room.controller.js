/**
 * src/controllers/room.controller.js
 */
const roomService                       = require('../services/room.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list       = asyncHandler(async (req, res) => {
  const { rooms, page, limit, total } = await roomService.listRooms(req.user.id, req.query);
  return paginatedResponse(res, { data: rooms, page, limit, total });
});
const create     = asyncHandler(async (req, res) => {
  const room = await roomService.createRoom(req.user.id, req.body);
  return successResponse(res, { message: 'Room created', data: room, statusCode: 201 });
});
const get        = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await roomService.getRoom(req.user.id, req.params.id) });
});
const join       = asyncHandler(async (req, res) => {
  const room = await roomService.joinRoom(req.user.id, req.body.code);
  return successResponse(res, { message: 'Joined room', data: room });
});
const leave      = asyncHandler(async (req, res) => {
  await roomService.leaveRoom(req.user.id, req.params.id);
  return successResponse(res, { message: 'Left room' });
});
const remove     = asyncHandler(async (req, res) => {
  await roomService.deleteRoom(req.user.id, req.params.id, req.app.get('io'));
  return successResponse(res, { message: 'Room deleted' });
});
const getMembers = asyncHandler(async (req, res) => {
  const { members, page, limit, total } = await roomService.getRoomMembers(req.params.id, req.query);
  return paginatedResponse(res, { data: members, page, limit, total });
});

module.exports = { list, create, get, join, leave, remove, getMembers };
