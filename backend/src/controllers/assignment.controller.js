/**
 * src/controllers/assignment.controller.js
 */
const assignmentService                           = require('../services/assignment.service');
const { successResponse, paginatedResponse }      = require('../utils/response');
const asyncHandler                                = require('../utils/asyncHandler');

const list   = asyncHandler(async (req, res) => {
  const { assignments, page, limit, total } = await assignmentService.listAssignments(req.user.id, req.query);
  return paginatedResponse(res, { data: assignments, page, limit, total });
});

const create = asyncHandler(async (req, res) => {
  const a = await assignmentService.createAssignment(req.user.id, req.body);
  return successResponse(res, { message: 'Assignment created', data: a, statusCode: 201 });
});

const getOne = asyncHandler(async (req, res) => {
  const a = await assignmentService.getAssignment(req.user.id, req.params.id);
  return successResponse(res, { data: a });
});

const update = asyncHandler(async (req, res) => {
  const a = await assignmentService.updateAssignment(req.user.id, req.params.id, req.body);
  return successResponse(res, { message: 'Assignment updated', data: a });
});

const remove = asyncHandler(async (req, res) => {
  await assignmentService.deleteAssignment(req.user.id, req.params.id);
  return successResponse(res, { message: 'Assignment deleted' });
});

module.exports = { list, create, getOne, update, remove };
