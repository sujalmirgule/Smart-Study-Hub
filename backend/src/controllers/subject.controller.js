/**
 * src/controllers/subject.controller.js
 */
const subjectService                         = require('../services/subject.service');
const { successResponse }                    = require('../utils/response');
const asyncHandler                           = require('../utils/asyncHandler');

const list   = asyncHandler(async (req, res) => {
  const subjects = await subjectService.listSubjects(req.user.id);
  return successResponse(res, { data: subjects });
});

const create = asyncHandler(async (req, res) => {
  const subject = await subjectService.createSubject(req.user.id, req.body);
  return successResponse(res, { message: 'Subject created', data: subject, statusCode: 201 });
});

const update = asyncHandler(async (req, res) => {
  const subject = await subjectService.updateSubject(req.user.id, req.params.id, req.body);
  return successResponse(res, { message: 'Subject updated', data: subject });
});

const remove = asyncHandler(async (req, res) => {
  await subjectService.deleteSubject(req.user.id, req.params.id);
  return successResponse(res, { message: 'Subject deleted' });
});

module.exports = { list, create, update, remove };
