/**
 * src/controllers/group.controller.js
 */
const groupService                      = require('../services/group.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list       = asyncHandler(async (req, res) => {
  const { groups, page, limit, total } = await groupService.listGroups(req.user.id, req.query);
  return paginatedResponse(res, { data: groups, page, limit, total });
});
const create     = asyncHandler(async (req, res) => {
  const group = await groupService.createGroup(req.user.id, req.body);
  return successResponse(res, { message: 'Group created', data: group, statusCode: 201 });
});
const get        = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await groupService.getGroup(req.params.id) });
});
const invite     = asyncHandler(async (req, res) => {
  const group = await groupService.inviteMember(req.params.id, req.user.id, req.body);
  return successResponse(res, { message: 'Member invited', data: group });
});
const remove     = asyncHandler(async (req, res) => {
  await groupService.deleteGroup(req.user.id, req.params.id);
  return successResponse(res, { message: 'Group deleted' });
});
const getMembers = asyncHandler(async (req, res) => {
  const { members, page, limit, total } = await groupService.getMembers(req.params.id, req.query);
  return paginatedResponse(res, { data: members, page, limit, total });
});

module.exports = { list, create, get, invite, remove, getMembers };
