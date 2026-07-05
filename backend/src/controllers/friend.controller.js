/**
 * src/controllers/friend.controller.js
 */
const friendService       = require('../services/friend.service');
const { successResponse } = require('../utils/response');
const asyncHandler        = require('../utils/asyncHandler');

const list          = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await friendService.listFriends(req.user.id) });
});

const sendRequest   = asyncHandler(async (req, res) => {
  const r = await friendService.sendRequest(req.user.id, req.body.email);
  return successResponse(res, { message: 'Friend request sent', data: r, statusCode: 201 });
});

const listRequests  = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await friendService.listRequests(req.user.id) });
});

const accept        = asyncHandler(async (req, res) => {
  await friendService.acceptRequest(req.user.id, req.params.id);
  return successResponse(res, { message: 'Friend request accepted' });
});

const reject        = asyncHandler(async (req, res) => {
  await friendService.rejectRequest(req.user.id, req.params.id);
  return successResponse(res, { message: 'Friend request rejected' });
});

const remove        = asyncHandler(async (req, res) => {
  await friendService.removeFriend(req.user.id, req.params.friendId);
  return successResponse(res, { message: 'Friend removed' });
});

module.exports = { list, sendRequest, listRequests, accept, reject, remove };
